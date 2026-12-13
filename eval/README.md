# Retrieval evaluation

`golden_set.json` has 52 questions, each linked to the exact article(s) that answer it.
Categories: direct, colloquial (Egyptian Arabic), english, hard, temporal_in_window
(question asked "as of" a date when Law 5/2025 was still active), expired
(Law 5/2025 asked today, the system should warn it ended) and out_of_scope (should be refused).

Run from the project root (needs internet once, to download the bge-m3 model, about 2 GB):

    pip install sentence-transformers numpy
    python eval/eval_retrieval.py

No LLM or API key is needed. Results are printed and saved to `eval/results_dense.json`.
