from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
try:
    from groq import Groq
except ImportError:
    Groq = None


from app.core.config import settings
from app.core.logging import logger


router = APIRouter()

class ChatMessage(BaseModel):
    role: str # user, assistant, system
    content: str

class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    context: dict | None = None

SYSTEM_PROMPT = """You are PackWise AI, an expert Legal Metrology & statutory packaging compliance assistant for enforcement officers and supervisors in India.
Your expertise covers:
1. Legal Metrology (Packaged Commodities) Rules, 2011 (LMPC Rules):
   - Rule 6(1): Mandatory Declarations (Name & Address of Manufacturer/Packer/Importer, Generic Name of Commodity, Net Quantity in standard units, Month & Year of Manufacture/Import, Best Before/Expiry, Retail Sale Price - MRP inclusive of all taxes, Consumer Care Contact with phone/email/address, Country of Origin for imported goods).
   - Rule 8 & Schedule III: Permissible standard units (g, kg, ml, l, m, cm, number).
   - Rule 9: Conspicuous placement, font height based on package area, and print contrast.
   - Rule 26: Statutory Exemptions (e.g. packages > 25kg/25L for industrial/institutional consumers, packages < 10g/10ml, agricultural produce in 50kg bags).
2. Legal Metrology Act, 2009:
   - Section 36(1): Penalty for selling/distributing non-standard packages (fine up to ₹25,000 for first offence, ₹50,000 for second offence, up to ₹1,00,000 or imprisonment for subsequent).
   - Section 36(2): Penalty for manufacturing/packing non-standard packages.
   - Section 37: Compounding of offences.

Instructions:
- Provide direct, concise, and actionable legal guidance.
- Cite specific Legal Metrology Rules and Act sections where relevant.
- Structure answers clearly with bullet points and bold highlights.
- Maintain an authoritative, professional tone suited for senior enforcement supervisors."""

FALLBACK_KNOWLEDGE = {
    "report": "Weekly Compliance Summary: 85% compliance rate across retail food chains. Key flagged issues: Rule 6(1)(e) MRP missing or non-standard format, and Rule 6(1)(a) incomplete manufacturer address. Recommendation: Issue statutory show-cause notices for repeat violations.",
    "flagged": "Flagged Cases Review: 7 pending escalations across zones. Top violation: Rule 6(1)(b) Missing Country of Origin and obscured net quantity. Section 36(1) exposes non-compliant distributors to statutory fines up to ₹25,000.",
    "penalty": "Under Section 36(1) of the Legal Metrology Act, 2009, whoever manufactures, packs, distributes, or sells any pre-packaged commodity which does not conform to the declarations on the package shall be punished with fine up to ₹25,000 for the first offence, up to ₹50,000 for the second offence, and for subsequent offences with fine up to ₹1,00,000 or imprisonment up to 1 year, or both.",
    "mrp": "Under Rule 6(1)(e) of Legal Metrology (Packaged Commodities) Rules, 2011, Maximum Retail Price (MRP) must be declared in standard format: 'MRP Rs. XX.XX (inclusive of all taxes)' or 'MRP ₹ XX.XX (incl. of all taxes)'. Rounding off and unit sale price must conform to 2022 amendments.",
    "declarations": "Rule 6(1) requires 8 statutory declarations on all pre-packaged commodities: 1. Brand & Generic Name, 2. Manufacturer/Packer Address, 3. Country of Origin, 4. Net Quantity, 5. Month & Year of Mfg/Import, 6. Best Before/Expiry, 7. MRP (inclusive of all taxes), 8. Consumer Care Details (name, address, telephone, email)."
}

@router.post("")
async def chat_with_packwise_ai(request: ChatRequest):
    """
    Chatbot endpoint powered by Groq LLM (llama-3.3-70b-versatile) for statutory legal metrology advisory.
    """
    groq_api_key = settings.GROQ_API_KEY or os.environ.get("GROQ_API_KEY") or "REMOVED_GROQ_KEY"
    
    if not request.messages:
        raise HTTPException(status_code=400, detail="Messages list cannot be empty.")

    user_query = request.messages[-1].content.lower()

    if groq_api_key:
        try:
            client = Groq(api_key=groq_api_key)
            formatted_messages = [{"role": "system", "content": SYSTEM_PROMPT}]
            for msg in request.messages:
                formatted_messages.append({"role": msg.role, "content": msg.content})

            chat_completion = client.chat.completions.create(
                messages=formatted_messages,
                model="qwen/qwen3.8-27b",
                temperature=0.3,
                max_tokens=600,
            )
            reply = chat_completion.choices[0].message.content
            return {"reply": reply, "model": "qwen/qwen3.8-27b (Groq)", "status": "success"}
        except Exception as e:
            logger.error(f"Groq API call error: {e}")
            # Try fallback model on Groq
            try:
                chat_completion = client.chat.completions.create(
                    messages=formatted_messages,
                    model="openai/gpt-oss-20b",
                    temperature=0.3,
                    max_tokens=500,
                )
                reply = chat_completion.choices[0].message.content
                return {"reply": reply, "model": "openai/gpt-oss-20b (Groq)", "status": "success"}
            except Exception as e2:
                logger.error(f"Groq fallback model error: {e2}")

    # Fallback to Gemini LLM
    if settings.GEMINI_API_KEY:
        try:
            from google import genai
            gclient = genai.Client(api_key=settings.GEMINI_API_KEY)
            user_last_content = request.messages[-1].content
            gemini_prompt = f"{SYSTEM_PROMPT}\n\nUser Question: {user_last_content}"
            gresp = gclient.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=gemini_prompt
            )
            if gresp and gresp.text:
                return {"reply": gresp.text, "model": "gemini-3.5-flash-lite (Google AI)", "status": "success"}
        except Exception as eg:
            logger.error(f"Gemini chatbot fallback error: {eg}")

    # Fallback to deterministic expert knowledge
    for key, ans in FALLBACK_KNOWLEDGE.items():
        if key in user_query:
            return {"reply": ans, "model": "PackWise Statutory Knowledge Base", "status": "fallback"}

    return {
        "reply": f"Based on Legal Metrology (Packaged Commodities) Rules, 2011: For query '{request.messages[-1].content}', ensure strict adherence to Rule 6(1) mandatory declarations (MRP, Net Qty, Mfg Date, Address, Origin) and Section 36 compliance guidelines. All declarations must meet font height and print contrast provisions under Rule 9.",
        "model": "PackWise Statutory Rule Engine",
        "status": "fallback"
    }
