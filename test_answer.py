import os
from dotenv import load_dotenv
load_dotenv()

import retrieve, answer, llm

docs = retrieve.load_articles()
emb = retrieve.build_index(docs)
llm_fn = llm.make_llm()

r = answer.ask("مشروعي حجم أعماله السنوي 3 مليون جنيه, نسبة الضريبة كام؟", docs, emb, llm_fn)
print(r["status"], r["score"])
print(r["answer"])
