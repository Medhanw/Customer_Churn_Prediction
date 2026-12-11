import json
import logging
import re
from typing import Any, Callable, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException, status

from backend import config

logger = logging.getLogger("retainly.llm")


class LLMProviderError(Exception):
    """Raised cleanly when the configured LLM provider cannot complete a request."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class LLMService:
    """
    Provider-abstracted conversational tool-calling LLM client supporting
    Google Gemini and OpenAI / OpenAI-compatible APIs over httpx.
    """

    def __init__(self, transport: Optional[httpx.BaseTransport] = None) -> None:
        self._transport = transport
        self._resolved_gemini_model: Dict[str, str] = {}

    def active_provider_info(self) -> Dict[str, Any]:
        pref = (config.LLM_PROVIDER or "auto").strip().lower()
        if pref in {"gemini", "vertex_express"}:
            if config.GEMINI_API_KEY:
                return {"configured": True, "provider": pref, "model": config.GEMINI_MODEL}
            return {"configured": False, "provider": pref, "model": config.GEMINI_MODEL}
        if pref in {"openai", "openai_compatible"}:
            if config.OPENAI_API_KEY:
                return {"configured": True, "provider": pref, "model": config.OPENAI_MODEL}
            return {"configured": False, "provider": pref, "model": config.OPENAI_MODEL}
        # Auto detect
        if config.GEMINI_API_KEY:
            return {"configured": True, "provider": "gemini", "model": config.GEMINI_MODEL}
        if config.OPENAI_API_KEY:
            return {"configured": True, "provider": "openai", "model": config.OPENAI_MODEL}
        return {"configured": False, "provider": "unconfigured", "model": None}

    def is_configured(self) -> bool:
        return bool(self.active_provider_info()["configured"])

    def _build_client(self) -> httpx.Client:
        kwargs: Dict[str, Any] = {"timeout": config.LLM_TIMEOUT_SECONDS}
        if self._transport is not None:
            kwargs["transport"] = self._transport
        return httpx.Client(**kwargs)

    def run_tool_augmented_chat(
        self,
        system_prompt: str,
        history_messages: List[Dict[str, str]],
        user_message: str,
        tool_declarations: List[Dict[str, Any]],
        tool_executor: Callable[[str, Dict[str, Any]], Dict[str, Any]],
        max_tool_rounds: int = 5,
    ) -> Tuple[str, List[Dict[str, Any]]]:
        info = self.active_provider_info()
        if not info["configured"]:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Retainly AI Assistant is not configured yet. Add GEMINI_API_KEY or OPENAI_API_KEY "
                    "to your backend environment (.env) to enable conversational dataset intelligence."
                ),
            )

        try:
            if info["provider"] in {"gemini", "vertex_express"}:
                return self._run_gemini(
                    model=info["model"],
                    system_prompt=system_prompt,
                    history_messages=history_messages,
                    user_message=user_message,
                    tool_declarations=tool_declarations,
                    tool_executor=tool_executor,
                    max_tool_rounds=max_tool_rounds,
                    force_vertex=(info["provider"] == "vertex_express"),
                )
            return self._run_openai(
                model=info["model"],
                system_prompt=system_prompt,
                history_messages=history_messages,
                user_message=user_message,
                tool_declarations=tool_declarations,
                tool_executor=tool_executor,
                max_tool_rounds=max_tool_rounds,
            )
        except LLMProviderError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message)

    # ------------------------------------------------------------------
    # Google Gemini REST API (generateContent + functionDeclarations)
    # ------------------------------------------------------------------

    @staticmethod
    def _to_gemini_schema(schema: Dict[str, Any]) -> Dict[str, Any]:
        t_map = {
            "object": "OBJECT",
            "string": "STRING",
            "integer": "INTEGER",
            "number": "NUMBER",
            "boolean": "BOOLEAN",
            "array": "ARRAY",
        }
        out: Dict[str, Any] = {}
        raw_t = str(schema.get("type", "string")).lower()
        out["type"] = t_map.get(raw_t, "STRING")
        if "description" in schema:
            out["description"] = schema["description"]
        if "enum" in schema:
            out["enum"] = schema["enum"]
        if raw_t == "object":
            props = schema.get("properties", {})
            out["properties"] = {k: LLMService._to_gemini_schema(v) for k, v in props.items()}
            if schema.get("required"):
                out["required"] = schema["required"]
        elif raw_t == "array" and "items" in schema:
            out["items"] = LLMService._to_gemini_schema(schema["items"])
        return out

    def _discover_gemini_model(
        self,
        client: httpx.Client,
        api_key: str,
        failed_model: str,
        err_hint: str = "",
    ) -> Optional[str]:
        """Resolve an active generateContent Gemini model, skipping one that just returned 404."""
        for m in re.finditer(r"models/([a-zA-Z0-9._\-]+)", err_hint or ""):
            suggested = m.group(1)
            if suggested and suggested != failed_model:
                return suggested

        for version in ("v1beta", "v1"):
            try:
                resp = client.get(
                    f"https://generativelanguage.googleapis.com/{version}/models",
                    headers={"x-goog-api-key": api_key},
                )
                if resp.status_code != 200:
                    continue
                models = resp.json().get("models") or []
                candidates: List[str] = []
                for m in models:
                    methods = m.get("supportedGenerationMethods") or []
                    name = str(m.get("name") or "")
                    short = name.split("/", 1)[-1]
                    if (
                        "generateContent" in methods
                        and "gemini" in short.lower()
                        and short != failed_model
                        and not any(bad in short.lower() for bad in ("-tts", "-image", "nano-banana", "omni"))
                    ):
                        candidates.append(short)
                if not candidates:
                    continue
                for preferred_prefix in ("gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3-flash"):
                    for c in candidates:
                        if c == preferred_prefix or c.startswith(preferred_prefix):
                            return c
                flash = [c for c in candidates if "flash" in c.lower() and "lite" not in c.lower()]
                if flash:
                    return flash[-1]
                any_flash = [c for c in candidates if "flash" in c.lower()]
                return any_flash[-1] if any_flash else candidates[-1]
            except Exception:
                continue
        return None

    @staticmethod
    def _extract_google_err(resp: httpx.Response) -> str:
        try:
            return str((resp.json().get("error") or {}).get("message") or "")[:500]
        except Exception:
            return ""

    def _run_gemini(
        self,
        model: str,
        system_prompt: str,
        history_messages: List[Dict[str, str]],
        user_message: str,
        tool_declarations: List[Dict[str, Any]],
        tool_executor: Callable[[str, Dict[str, Any]], Dict[str, Any]],
        max_tool_rounds: int,
        force_vertex: bool = False,
    ) -> Tuple[str, List[Dict[str, Any]]]:
        api_key = config.GEMINI_API_KEY
        cache_key = f"{api_key[:10]}:{model}"
        active_model = self._resolved_gemini_model.get(cache_key, model)
        use_vertex = force_vertex

        def _endpoint(target_model: str, vertex: bool) -> str:
            if vertex:
                return f"https://aiplatform.googleapis.com/v1/publishers/google/models/{target_model}:generateContent"
            return f"https://generativelanguage.googleapis.com/v1beta/models/{target_model}:generateContent"

        contents: List[Dict[str, Any]] = []
        for msg in history_messages:
            role = "model" if msg["role"] == "assistant" else "user"
            contents.append({"role": role, "parts": [{"text": msg["content"]}]})
        contents.append({"role": "user", "parts": [{"text": user_message}]})

        gemini_tools = [
            {
                "functionDeclarations": [
                    {
                        "name": t["name"],
                        "description": t["description"],
                        "parameters": self._to_gemini_schema(t.get("parameters", {"type": "object", "properties": {}})),
                    }
                    for t in tool_declarations
                ]
            }
        ] if tool_declarations else None

        executed_tools: List[Dict[str, Any]] = []
        tried_discovery = False
        tried_vertex_fallback = False
        tried_models = {active_model}
        fallback_queue = [
            m for m in ("gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-flash-lite-latest")
            if m != active_model
        ]

        with self._build_client() as client:
            for _ in range(max_tool_rounds + 5):
                body: Dict[str, Any] = {
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": contents,
                    "generationConfig": {"temperature": 0.2},
                }
                if gemini_tools:
                    body["tools"] = gemini_tools

                url = _endpoint(active_model, use_vertex)
                try:
                    resp = client.post(
                        url,
                        headers={
                            "Content-Type": "application/json",
                            "x-goog-api-key": api_key,
                        },
                        json=body,
                    )
                except httpx.TimeoutException:
                    raise LLMProviderError("AI provider request timed out. Please try again.", 504)
                except Exception as exc:
                    logger.error("Gemini HTTP error: %s", type(exc).__name__)
                    raise LLMProviderError("Unable to reach the configured AI provider.", 502)

                if resp.status_code == 404 and not use_vertex and not tried_discovery:
                    tried_discovery = True
                    err_hint = self._extract_google_err(resp)
                    discovered = self._discover_gemini_model(client, api_key, active_model, err_hint=err_hint)
                    if discovered and discovered not in tried_models:
                        logger.info("Auto-resolved Gemini model '%s' -> '%s'", active_model, discovered)
                        active_model = discovered
                        tried_models.add(discovered)
                        self._resolved_gemini_model[cache_key] = discovered
                        continue

                if resp.status_code == 503 and not use_vertex and fallback_queue:
                    next_model = None
                    while fallback_queue:
                        cand = fallback_queue.pop(0)
                        if cand not in tried_models:
                            next_model = cand
                            break
                    if next_model:
                        logger.warning("Gemini model '%s' returned 503 high demand; failing over to '%s'", active_model, next_model)
                        active_model = next_model
                        tried_models.add(next_model)
                        continue

                if resp.status_code in {401, 403} and api_key.startswith("AQ.") and not use_vertex and not tried_vertex_fallback:
                    tried_vertex_fallback = True
                    use_vertex = True
                    continue

                if resp.status_code == 429:
                    raise LLMProviderError("AI provider rate limit exceeded. Please wait a moment and retry.", 429)
                if resp.status_code in {401, 403}:
                    detail = self._extract_google_err(resp)
                    logger.error("Gemini auth error status=%s detail=%s", resp.status_code, detail)
                    suffix = f": {detail}" if detail else ""
                    raise LLMProviderError(f"AI provider authentication failed. Check GEMINI_API_KEY{suffix}.", 502)
                if resp.status_code >= 400:
                    err_msg = self._extract_google_err(resp)
                    logger.error("Gemini API error status=%s detail=%s", resp.status_code, err_msg)
                    suffix = f": {err_msg}" if err_msg else ""
                    raise LLMProviderError(f"AI provider returned an error (HTTP {resp.status_code}){suffix}.", 502)

                data = resp.json()
                candidates = data.get("candidates") or []
                if not candidates:
                    raise LLMProviderError("AI provider returned an empty response.", 502)

                model_content = candidates[0].get("content") or {}
                parts = model_content.get("parts") or []
                contents.append({"role": "model", "parts": parts})

                fn_calls = [p["functionCall"] for p in parts if "functionCall" in p]
                if not fn_calls:
                    text_parts = [p.get("text", "") for p in parts if "text" in p]
                    final_text = "\n".join(t for t in text_parts if t).strip()
                    if not final_text:
                        raise LLMProviderError("AI provider returned no text response.", 502)
                    return final_text, executed_tools

                response_parts = []
                for fc in fn_calls:
                    t_name = fc.get("name", "")
                    t_args = fc.get("args") or {}
                    t_res = tool_executor(t_name, t_args)
                    executed_tools.append({"tool": t_name, "arguments": t_args})
                    response_parts.append({
                        "functionResponse": {
                            "name": t_name,
                            "response": t_res,
                        }
                    })
                contents.append({"role": "user", "parts": response_parts})

        raise LLMProviderError("AI assistant exceeded maximum reasoning steps for this query.", 502)

    # ------------------------------------------------------------------
    # OpenAI / OpenAI-Compatible API (/chat/completions + tools)
    # ------------------------------------------------------------------

    def _run_openai(
        self,
        model: str,
        system_prompt: str,
        history_messages: List[Dict[str, str]],
        user_message: str,
        tool_declarations: List[Dict[str, Any]],
        tool_executor: Callable[[str, Dict[str, Any]], Dict[str, Any]],
        max_tool_rounds: int,
    ) -> Tuple[str, List[Dict[str, Any]]]:
        url = f"{config.OPENAI_BASE_URL}/chat/completions"
        messages: List[Dict[str, Any]] = [{"role": "system", "content": system_prompt}]
        for msg in history_messages:
            messages.append({"role": msg["role"], "content": msg["content"]})
        messages.append({"role": "user", "content": user_message})

        oa_tools = [
            {
                "type": "function",
                "function": {
                    "name": t["name"],
                    "description": t["description"],
                    "parameters": t.get("parameters", {"type": "object", "properties": {}}),
                },
            }
            for t in tool_declarations
        ] if tool_declarations else None

        executed_tools: List[Dict[str, Any]] = []

        with self._build_client() as client:
            for _ in range(max_tool_rounds + 1):
                body: Dict[str, Any] = {
                    "model": model,
                    "messages": messages,
                    "temperature": 0.2,
                }
                if oa_tools:
                    body["tools"] = oa_tools
                    body["tool_choice"] = "auto"

                try:
                    resp = client.post(
                        url,
                        headers={
                            "Content-Type": "application/json",
                            "Authorization": f"Bearer {config.OPENAI_API_KEY}",
                        },
                        json=body,
                    )
                except httpx.TimeoutException:
                    raise LLMProviderError("AI provider request timed out. Please try again.", 504)
                except Exception as exc:
                    logger.error("OpenAI HTTP error: %s", type(exc).__name__)
                    raise LLMProviderError("Unable to reach the configured AI provider.", 502)

                if resp.status_code == 429:
                    raise LLMProviderError("AI provider rate limit exceeded. Please wait a moment and retry.", 429)
                if resp.status_code in {401, 403}:
                    raise LLMProviderError("AI provider authentication failed. Check OPENAI_API_KEY.", 502)
                if resp.status_code >= 400:
                    logger.error("OpenAI API error status=%s", resp.status_code)
                    raise LLMProviderError(f"AI provider returned an error (HTTP {resp.status_code}).", 502)

                data = resp.json()
                choices = data.get("choices") or []
                if not choices:
                    raise LLMProviderError("AI provider returned an empty response.", 502)

                assistant_msg = choices[0].get("message") or {}
                messages.append(assistant_msg)

                tool_calls = assistant_msg.get("tool_calls") or []
                if not tool_calls:
                    content = (assistant_msg.get("content") or "").strip()
                    if not content:
                        raise LLMProviderError("AI provider returned no text response.", 502)
                    return content, executed_tools

                for tc in tool_calls:
                    fn = tc.get("function") or {}
                    t_name = fn.get("name", "")
                    raw_args = fn.get("arguments") or "{}"
                    try:
                        t_args = json.loads(raw_args) if isinstance(raw_args, str) else raw_args
                    except Exception:
                        t_args = {}
                    t_res = tool_executor(t_name, t_args)
                    executed_tools.append({"tool": t_name, "arguments": t_args})
                    messages.append({
                        "role": "tool",
                        "tool_call_id": tc.get("id", t_name),
                        "content": json.dumps(t_res),
                    })

        raise LLMProviderError("AI assistant exceeded maximum reasoning steps for this query.", 502)


llm_service = LLMService()
