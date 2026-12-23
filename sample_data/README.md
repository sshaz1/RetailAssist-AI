# Northstar Retail sample data

This is a fictional training knowledge base, not an actual retailer's policies or legal guidance.

## Contents

- 18 policies across customer service, store operations, IT support, employee policies and escalation procedures.
- 5 text-based PDFs, 6 Markdown files and 7 plain text documents.
- 38 evaluation questions (30 answerable, 8 unanswerable).
- A manifest of document paths, hashes and word counts.

## Usage

Only upload the files under `knowledge_base/` to RetailAssist AI. Do NOT upload this README or the evaluation folder: the answer key would leak into the retrieval corpus.

The four initial sample policies have expanded replacements using their original filenames. Remove their old database records before uploading the replacements, otherwise the changed bytes produce different hashes and both versions will remain searchable. If you wish to preserve them, back them up outside the knowledge base first. Keep all other existing user documents.

For evaluation, use `evaluation/knowledge_questions.json`: expected answers are reference answers, not measured AI outputs. For single_source cases, the named policy must support the answer. For multiple_acceptable_sources, any listed policy may support the answer. For multi_source cases, all listed policies are required. For unanswerable cases, the assistant should acknowledge that the provided documents are insufficient; it should not invent information.

The manifest is not a retrieval evaluation result. Actual scores, citations and model responses will be collected during Phase 4.

## Scope

The documents contain deliberately fictional operational rules. They do not specify real employment entitlements or override applicable law. No real customer or employee information is included.
