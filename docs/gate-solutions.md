# Importing worked solutions

During review, choose **With solutions** to navigate directly between questions that have notes. Paper, topic and unit practice all use the original paper position. Scoring always uses the archive key. A **Solution draft** has passed a final-answer check. Its reasoning may still contain mistakes.

## Prepare a batch

Use Node 22 or newer. Keep inputs and reports outside the public repository. Use only material you can share. Extract the steps without conversations, account details, document links or personal notes. Use a JSON array with one record per question. This example illustrates the format for an already covered question.

~~~json
[
  {
    "paper": "EC2023",
    "number": "Q31",
    "answer": "10",
    "solution": "For a full-scale sine input, solve \\(6.02N+1.76=61.96\\) to obtain ten bits."
  }
]
~~~

Use the paper ID including its session and the printed label such as "EC Q1" or "GA Q1". If both identifiers are absent, an exact, unique question stem of at least 30 characters can identify a record. Supply it as "stem". Similarity suggestions never authorize insertion. A supplied stem must agree with the archive, even when the ID matches. Provide all selected letters for a multiple-select question and a single numerical value in the requested units for a numerical question.

## Check and import

~~~sh
node scripts/gate-solution-batch.mjs check ../answers.json ../review.json
~~~

The report starts with approval off for every candidate. Compare the question and diagram, units, intermediate steps and final answer with the original before selecting entries. Matching letters alone can conceal a wrong question. Remove private details and check attribution. Set the nested field "entry.approved" to true only for the selected drafts. Resolve conflicting versions in the source and run the check again with a fresh output path.

~~~sh
node scripts/gate-solution-batch.mjs apply ../review.json
node --test tests/gate-review.test.cjs tests/gate-solution-batch.test.cjs
~~~

The importer checks the source fingerprint and key again, then replaces the generated bank in one file operation. It skips unselected records, protects existing notes and rejects stale or invalid selections. Review the diff in [the generated bank](../test-centre/gate-worked.mjs) before committing. When changing an archived question, recheck its draft against the original before updating the fingerprint. The browser test renders the imported equations with the same MathJax version used on the site.
