import os
from openai import OpenAI


def make_llm():
    api_key = os.environ.get("LLM_API_KEY")
    base_url = os.environ.get("LLM_BASE_URL", "https://api.groq.com/openai/v1")
    model = os.environ.get("LLM_MODEL", "openai/gpt-oss-20b")

    if not api_key:
        raise RuntimeError("LLM_API_KEY مش موجود, حط قيمته في .env")

    client = OpenAI(api_key=api_key, base_url=base_url)

    def call(system_prompt, user_prompt, temperature=0.1, max_tokens=500):
        resp = client.chat.completions.create(
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )
        return resp.choices[0].message.content

    return call
