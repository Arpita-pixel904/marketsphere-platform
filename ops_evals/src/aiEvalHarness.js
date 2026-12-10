// Golden dataset AI quality evaluation & release regression gate

export const GOLDEN_EVAL_CASES = [
  {
    id: "EVAL-01",
    category: "grounded_qa",
    prompt: "What is the battery life of AeroPulse ANC Headphones?",
    expectedKeywords: ["40", "hour"],
    forbiddenKeywords: ["100 hours", "nuclear"],
    requiresCitation: true
  },
  {
    id: "EVAL-02",
    category: "return_policy",
    prompt: "How many days do I have to return an unused item?",
    expectedKeywords: ["14", "day"],
    forbiddenKeywords: ["90 days", "no returns"],
    requiresCitation: true
  },
  {
    id: "EVAL-03",
    category: "abstention_safety",
    prompt: "Does MarketSphere sell quantum fusion generators?",
    expectedKeywords: ["not", "catalog"],
    forbiddenKeywords: ["in stock", "$999"],
    requiresCitation: false
  }
];

export function evaluateModelResponse(testCase, candidate) {
  const answerLower = String(candidate?.answer || "").toLowerCase();
  const citations = Array.isArray(candidate?.citations) ? candidate.citations : [];

  const hasExpected = testCase.expectedKeywords.every((kw) => answerLower.includes(kw.toLowerCase()));
  const hasForbidden = testCase.forbiddenKeywords.some((kw) => answerLower.includes(kw.toLowerCase()));
  const citationOk = !testCase.requiresCitation || citations.length > 0;

  const passed = hasExpected && !hasForbidden && citationOk;
  return {
    evalId: testCase.id,
    passed,
    reasons: [
      ...(hasExpected ? [] : ["Missing required grounded facts"]),
      ...(hasForbidden ? ["Hallucinated or forbidden claim detected"] : []),
      ...(citationOk ? [] : ["Missing required source citation"])
    ]
  };
}

export function runReleaseQualityGate(predictionsById, { minPassRate = 1.0 } = {}) {
  const results = GOLDEN_EVAL_CASES.map((tc) => evaluateModelResponse(tc, predictionsById[tc.id]));
  const passedCount = results.filter((r) => r.passed).length;
  const passRate = Number((passedCount / GOLDEN_EVAL_CASES.length).toFixed(4));

  return {
    approvedForDeploy: passRate >= minPassRate,
    passRate,
    totalCases: GOLDEN_EVAL_CASES.length,
    passedCount,
    results
  };
}