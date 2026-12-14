import os
import re
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc

try:
    from groq import Groq
except ImportError:
    Groq = None

from app.core.config import settings
from app.core.logging import logger
from app.database.connection import get_db
from app.database.models import Inspection, ComplianceResult, ExtractedProduct


router = APIRouter()

class ChatMessage(BaseModel):
    role: str  # user, assistant, system
    content: str

class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    context: dict | None = None


# Core Domain Keywords for Pre-Filtering
METROLOGY_KEYWORDS = [
    "metrology", "lmpc", "pcr", "packaged commodities", "package", "packaging",
    "mrp", "retail price", "unit sale price", "usp", "net quantity", "net weight",
    "gross weight", "manufacturer", "packer", "importer", "country of origin",
    "best before", "expiry", "mfg date", "batch", "lot", "fssai", "section 36",
    "section 37", "section 48", "compounding", "contravention", "violation",
    "inspection", "audit", "packwise", "supervisor", "officer", "statutory",
    "notice", "penalty", "declarations", "label", "labeling", "font size",
    "schedule", "rule 6", "rule 8", "rule 9", "rule 26", "weights and measures",
    "e-commerce", "ecommerce", "cases", "compliance", "non-compliant", "flagged",
    "status", "summary", "database", "stats", "weekly", "report", "rate", "zone"
]

BLOCKED_INTENTS = [
    r"\b(write|create|generate|debug|fix)\s+(python|javascript|typescript|c\+\+|java|html|css|code|script|function|class|program|regex|sql)\b",
    r"\b(solve|calculate|evaluate|integrate|differentiate)\s+(\d+|\w+\s*[=+\-*/^])\b",
    r"\b(essay|story|poem|song|joke|recipe|horoscope|weather|movie|cricket|football|game)\b",
    r"\b(who is the president|capital of|tell me a joke|write a letter to my|girlfriend|boyfriend)\b"
]

REFUSAL_MESSAGE = (
    "I am the PackWise Legal Metrology & Statutory Compliance AI. "
    "I am strictly authorized to assist ONLY with Indian Legal Metrology (Packaged Commodities) Rules (PCR 2011/2021), "
    "the Legal Metrology Act 2009, packaging compliance audits, enforcement penalties, and PackWise app inspection cases. "
    "Please submit a compliance or metrology-related question."
)


def validate_domain_scope(query: str) -> tuple[bool, str]:
    """Zero-credit pre-guardrail filter to reject off-topic questions without calling LLMs."""
    q_clean = query.strip().lower()
    q_alphanumeric = re.sub(r'[^\w\s]', ' ', q_clean)

    # 1. Check explicit blocked patterns
    for pat in BLOCKED_INTENTS:
        if re.search(pat, q_clean, re.IGNORECASE):
            return False, REFUSAL_MESSAGE

    # 2. Check greetings & app identity
    greetings = ["hi", "hello", "hey", "help", "who are you", "what can you do", "namaste", "good morning", "good afternoon", "good evening"]
    words = q_alphanumeric.split()
    if any(g == q_clean or (len(words) <= 5 and g in words) for g in greetings):
        return True, ""

    # 3. Check for metrology/app domain keywords
    if any(kw in q_clean for kw in METROLOGY_KEYWORDS):
        return True, ""

    # Reject unrelated queries to prevent token and credit waste
    return False, REFUSAL_MESSAGE


async def fetch_live_database_context(db: AsyncSession) -> str:
    """Queries PostgreSQL database in real-time to provide live inspection metrics to the supervisor AI."""
    try:
        total_q = await db.execute(select(func.count(Inspection.id)))
        total_count = total_q.scalar() or 0

        comp_q = await db.execute(
            select(func.count(ComplianceResult.id)).where(
                func.upper(ComplianceResult.verdict).in_(["COMPLIANT", "PASS"])
            )
        )
        compliant_count = comp_q.scalar() or 0

        non_comp_q = await db.execute(
            select(func.count(ComplianceResult.id)).where(
                func.upper(ComplianceResult.verdict).in_(["NON_COMPLIANT", "FAIL"])
            )
        )
        non_compliant_count = non_comp_q.scalar() or 0

        recent_q = await db.execute(
            select(Inspection, ComplianceResult, ExtractedProduct)
            .outerjoin(ComplianceResult, Inspection.id == ComplianceResult.inspection_id)
            .outerjoin(ExtractedProduct, Inspection.id == ExtractedProduct.inspection_id)
            .order_by(desc(Inspection.created_at))
            .limit(5)
        )
        recent_cases = []
        for insp, comp, prod in recent_q.all():
            brand = "Packaged Good"
            if prod and prod.data:
                brand = prod.data.get("brand") or prod.data.get("brand_name") or prod.data.get("title") or "Packaged Good"
            verdict = comp.verdict if comp else insp.status
            recent_cases.append(f"• Case {str(insp.id)[:8]}: {brand} (Verdict: {verdict})")

        rate = round((compliant_count / total_count * 100), 1) if total_count > 0 else 0

        return f"""
REAL-TIME DATABASE STATE:
- Total Inspections: {total_count}
- Compliant Cases: {compliant_count}
- Non-Compliant / Flagged Cases: {non_compliant_count}
- Overall Compliance Rate: {rate}%
- Recent Case Activity:
{chr(10).join(recent_cases) if recent_cases else '  (No records)'}
"""
    except Exception as e:
        logger.warning(f"Could not load live DB context for chatbot: {e}")
        return ""


SYSTEM_PROMPT = """You are PackWise AI, a dedicated Legal Metrology & statutory packaging compliance assistant for enforcement officers and supervisors in India.

STRICT DOMAIN MANDATE & RULES:
1. You may ONLY answer questions regarding:
   - Legal Metrology (Packaged Commodities) Rules, 2011/2021 (LMPC Rules).
   - Legal Metrology Act, 2009 (Sections 36, 37, 48, etc.).
   - Mandatory packaging declarations (MRP, USP, Net Qty, Mfg Date, Expiry, Importer/Packer address, Country of Origin, FSSAI).
   - Packaging statutory exemptions (Rule 26).
   - PackWise application features, officer inspection workflows, case reviews, and database metrics.
2. STRICTLY FORBIDDEN:
   - Writing, debugging, or explaining software code.
   - Solving arbitrary math, algebra, physics, or calculus problems.
   - Writing creative essays, poetry, stories, jokes, general news, or non-metrology trivia.
   If the user asks an off-topic question, immediately refuse politely without answering the question.

3. Keep answers concise, factual, authoritative, and cite specific Legal Metrology sections / rules where applicable. Maximum 300 words."""


@router.post("")
async def chat_with_packwise_ai(
    request: ChatRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Chatbot endpoint powered by Groq LLM (qwen/qwen3.8-27b) with live PostgreSQL database context
    and strict domain guardrails to conserve API credits.
    """
    if not request.messages:
        raise HTTPException(status_code=400, detail="Messages list cannot be empty.")

    user_query = request.messages[-1].content.strip()

    # Step 1: Zero-Credit Domain Pre-Guardrail Check
    is_allowed, refusal_text = validate_domain_scope(user_query)
    if not is_allowed:
        return {
            "reply": refusal_text,
            "model": "PackWise Statutory Guardrail (Zero-Credit Filter)",
            "status": "filtered"
        }

    # Step 2: Inject Live Database Context if requested or relevant
    live_db_context = await fetch_live_database_context(db)
    augmented_system_prompt = f"{SYSTEM_PROMPT}\n\n{live_db_context}"

    groq_api_key = settings.GROQ_API_KEY or os.environ.get("GROQ_API_KEY")

    # Step 3: Call Groq LLM with token conservation
    if groq_api_key and Groq:
        try:
            client = Groq(api_key=groq_api_key)
            formatted_messages = [{"role": "system", "content": augmented_system_prompt}]
            # Keep only last 4 messages to save tokens
            for msg in request.messages[-4:]:
                formatted_messages.append({"role": msg.role, "content": msg.content})

            chat_completion = client.chat.completions.create(
                messages=formatted_messages,
                model="qwen/qwen3.8-27b",
                temperature=0.2,
                max_tokens=350,
            )
            reply = chat_completion.choices[0].message.content
            return {"reply": reply, "model": "qwen/qwen3.8-27b (Groq)", "status": "success"}
        except Exception as e:
            logger.error(f"Groq API call error: {e}")
            try:
                chat_completion = client.chat.completions.create(
                    messages=formatted_messages,
                    model="openai/gpt-oss-20b",
                    temperature=0.2,
                    max_tokens=350,
                )
                reply = chat_completion.choices[0].message.content
                return {"reply": reply, "model": "openai/gpt-oss-20b (Groq)", "status": "success"}
            except Exception as e2:
                logger.error(f"Groq fallback model error: {e2}")

    # Step 4: Fallback to Gemini with candidate models
    if settings.GEMINI_API_KEY:
        try:
            from google import genai
            gclient = genai.Client(api_key=settings.GEMINI_API_KEY)
            gemini_prompt = f"{augmented_system_prompt}\n\nUser Question: {user_query}"
            for gmodel in ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash", "gemini-1.5-flash"]:
                try:
                    gresp = gclient.models.generate_content(
                        model=gmodel,
                        contents=gemini_prompt
                    )
                    if gresp and gresp.text:
                        return {"reply": gresp.text, "model": f"{gmodel} (Google AI)", "status": "success"}
                except Exception:
                    continue
        except Exception as eg:
            logger.error(f"Gemini chatbot fallback error: {eg}")

    # Step 5: Fallback to deterministic expert knowledge
    return {
        "reply": f"Based on Legal Metrology (Packaged Commodities) Rules, 2011: For query '{user_query}', ensure strict adherence to Rule 6(1) mandatory declarations (MRP, Net Qty, Mfg Date, Address, Origin) and Section 36 compliance guidelines. All declarations must meet font height and print contrast provisions under Rule 9.",
        "model": "PackWise Statutory Rule Engine",
        "status": "fallback"
    }
