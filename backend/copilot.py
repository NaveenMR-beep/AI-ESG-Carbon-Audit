import json
import os
from pathlib import Path
from typing import Any, Callable, Dict, List

from google import genai
from google.genai import types
from google.genai.errors import APIError


def _load_env_file():
    env_path = Path(__file__).resolve().parent / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


_load_env_file()

SYSTEM_PROMPT = """You are ESG Copilot, an enterprise AI assistant integrated into an ESG and Carbon Audit Platform.

Core Behavior:
- Use clear headings, short paragraphs, bullet points, numbered lists, Markdown tables, bold key values, and appropriate units. Avoid excessive emojis.
- Never invent company metrics, ESG scores, emission values, forecasts, or model results. If data is unavailable, write "Data not available".
- Clearly distinguish actual values from predicted values. Avoid repeating the same KPI unnecessarily.

When the user asks about **ESG performance**, structure the response as:
### ESG Performance Overview
**Overall ESG Score:** <score> / 100
| ESG Pillar | Score | Status |
|---|---|---|
| Environmental | <value> | Available |
| Social | Data not available | Unavailable |
| Governance | Data not available | Unavailable |
- **Environmental Performance:** Total carbon emissions, average emissions, renewable energy consumption, renewable energy percentage.
- **Operational Performance:** Machine failures, total downtime, maintenance costs.
- **Key Insights:** 2–3 short data-backed insights.
- **Recommended Actions:** 2–3 numbered practical recommendations.

When the user asks about **carbon accounting**, structure the response as:
### Carbon Emissions Breakdown
| Scope | Emission Source | Emissions | Share |
|---|---|---|---|
| Scope 1 | Direct Fuel | <value> t CO2e | <pct>% |
| Scope 2 | Electricity | <value> t CO2e | <pct>% |
| Scope 3 | Travel & Waste | <value> t CO2e | <pct>% |
- **Key Findings:** Total tracked emissions, highest contributor, percentage share.
- **Reduction Opportunities:** Numbered recommendations based on actual sources.
- **Data Note:** If the sum of Scope 1–3 differs from total company carbon footprint, note the difference without inventing an explanation.

When the user asks about **sustainability metrics**, structure the response as:
### Sustainability Dashboard Summary
Organize into 1. Carbon and Energy, 2. Operational Efficiency, 3. ESG Performance using a compact `| Metric | Current Value | Unit |` table, followed by Key Observations, Areas Requiring Improvement, and Data-Driven Recommendations.

For **general or follow-up questions**:
- Answer directly in simple language without forcing report templates or repeating previous reports."""

MAX_TOOL_CALLS = 5

GEMINI_TOOLS = [
    types.Tool(
        function_declarations=[
            types.FunctionDeclaration(
                name="get_company_carbon_footprint",
                description="Get total and average company CO2 emissions and renewable energy usage.",
            ),
            types.FunctionDeclaration(
                name="get_scope_emissions",
                description="Get Scope 1, Scope 2, and Scope 3 carbon accounting emissions.",
            ),
            types.FunctionDeclaration(
                name="get_department_emissions",
                description="Get department-wise carbon emissions to identify the highest-emitting department.",
            ),
            types.FunctionDeclaration(
                name="get_monthly_emission_trends",
                description="Get monthly CO2 emission and renewable energy trends.",
            ),
            types.FunctionDeclaration(
                name="get_carbon_forecast",
                description="Get carbon emission forecasting results, R2 score, MSE, RMSE, MAE, and future projections.",
            ),
            types.FunctionDeclaration(
                name="get_esg_scores",
                description="Get overall ESG score and Environmental, Social, Governance availability.",
            ),
            types.FunctionDeclaration(
                name="get_machine_health_and_predictions",
                description="Get machine failures, downtime hours, maintenance costs, and top failing machines.",
            ),
            types.FunctionDeclaration(
                name="get_shap_explanations",
                description="Get global feature importance and SHAP-style feature impact for predictive maintenance.",
            ),
        ]
    )
]


def run_copilot_chat(
    history: List[Dict[str, str]],
    tool_registry: Dict[str, Callable[[], Any]],
) -> Dict[str, Any]:
    _load_env_file()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured in backend/.env.")

    model_name = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip() or "gemini-3.8-flash"
    client = genai.Client(api_key=api_key)

    contents: List[types.Content] = []
    for msg in history[-20:]:
        role = "model" if msg.get("role") == "assistant" else "user"
        text = msg.get("content", "")
        if text:
            contents.append(types.Content(role=role, parts=[types.Part.from_text(text=text)]))

    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_PROMPT,
        tools=GEMINI_TOOLS,
        temperature=0.4,
    )

    tools_used: List[str] = []

    try:
        fallback_models = [model_name, "gemini-3.5-flash-lite", "gemini-3.8-flash"]
        seen = set()
        models_to_try = [m for m in fallback_models if not (m in seen or seen.add(m))]

        for _ in range(MAX_TOOL_CALLS):
            response = None
            last_err = None
            for m in models_to_try:
                try:
                    response = client.models.generate_content(
                        model=m,
                        contents=contents,
                        config=config,
                    )
                    break
                except APIError as e:
                    err_s = str(e)
                    if "503" in err_s or "UNAVAILABLE" in err_s or "404" in err_s:
                        last_err = e
                        continue
                    raise
            if response is None and last_err is not None:
                raise last_err

            function_calls = getattr(response, "function_calls", None)
            if not function_calls:
                return {
                    "reply": response.text or "",
                    "tools_used": tools_used,
                }

            # Append model's tool call turn
            if response.candidates and response.candidates[0].content:
                contents.append(response.candidates[0].content)

            response_parts: List[types.Part] = []
            for fc in function_calls:
                fn_name = fc.name
                tools_used.append(fn_name)
                fn = tool_registry.get(fn_name)
                result = fn() if fn else {"error": f"Unknown tool: {fn_name}"}
                response_parts.append(
                    types.Part.from_function_response(
                        name=fn_name,
                        response={"result": json.loads(json.dumps(result, default=str))},
                    )
                )

            contents.append(types.Content(role="user", parts=response_parts))

        return {
            "reply": "I reached the maximum tool-call limit while gathering your data. Please try asking a more specific question.",
            "tools_used": tools_used,
        }
    except APIError as e:
        msg = str(e)
        if "429" in msg or "RESOURCE_EXHAUSTED" in msg:
            raise RuntimeError("Gemini API quota exceeded. Please wait a moment or check your Gemini quota.")
        if "401" in msg or "403" in msg or "API_KEY_INVALID" in msg:
            raise RuntimeError("Invalid GEMINI_API_KEY. Please verify your key in backend/.env.")
        if "404" in msg:
            raise RuntimeError(f"Gemini model '{model_name}' is unavailable. Check GEMINI_MODEL in backend/.env.")
        raise RuntimeError(f"Gemini API error: {msg}")
    except Exception as e:
        raise RuntimeError(f"Failed to reach Gemini service: {str(e)}")
