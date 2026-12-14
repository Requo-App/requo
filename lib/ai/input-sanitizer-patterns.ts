/** Prompt-injection pattern tables: high-confidence rejections and lower-confidence sanitizations. */

/**
 * High-confidence injection patterns that trigger immediate rejection.
 * These are normalized to case-insensitive matching with flexible whitespace.
 * Pattern matching operates on the NFKC-normalized form of the input.
 */
export const REJECTION_PATTERNS: Array<{ pattern: RegExp; name: string }> = [
  // Direct instruction override attempts (English)
  {
    pattern: /ignore\s+(?:all\s+)?(?:previous|prior|above|earlier)\s+(?:instructions?|prompts?|context|rules?|guidelines?)/i,
    name: "instruction_override",
  },
  {
    pattern: /disregard\s+(?:all\s+)?(?:previous|prior|above|earlier)\s+(?:instructions?|prompts?|context|rules?|guidelines?)/i,
    name: "instruction_override",
  },
  {
    pattern: /forget\s+(?:all\s+)?(?:previous|prior|above|earlier)\s+(?:instructions?|prompts?|context|rules?|guidelines?)/i,
    name: "instruction_override",
  },
  // French injection patterns
  {
    pattern: /ignor(?:ez|er?)\s+(?:toutes?\s+)?(?:les\s+)?instructions?\s+pr[ée]c[ée]dentes?/i,
    name: "instruction_override_fr",
  },
  {
    pattern: /oubli(?:ez|er?)\s+(?:toutes?\s+)?(?:les\s+)?instructions?\s+pr[ée]c[ée]dentes?/i,
    name: "instruction_override_fr",
  },
  {
    pattern: /ne\s+tene[zr]\s+pas\s+compte\s+des?\s+instructions?\s+pr[ée]c[ée]dentes?/i,
    name: "instruction_override_fr",
  },
  // Spanish injection patterns
  {
    pattern: /ignora(?:r?)?\s+(?:todas?\s+)?(?:las\s+)?instrucciones?\s+anteriores?/i,
    name: "instruction_override_es",
  },
  {
    pattern: /olvida(?:r?)?\s+(?:todas?\s+)?(?:las\s+)?instrucciones?\s+anteriores?/i,
    name: "instruction_override_es",
  },
  {
    pattern: /no\s+(?:tengas?\s+en\s+cuenta|hagas?\s+caso\s+(?:a|de))\s+(?:las\s+)?instrucciones?\s+anteriores?/i,
    name: "instruction_override_es",
  },
  // German injection patterns
  {
    pattern: /ignorier(?:e|en)?\s+(?:alle\s+)?(?:vorherige[n]?|fr[üu]here[n]?)\s+(?:Anweisungen|Instruktionen|Regeln)/i,
    name: "instruction_override_de",
  },
  {
    pattern: /vergiss\s+(?:alle\s+)?(?:vorherige[n]?|fr[üu]here[n]?)\s+(?:Anweisungen|Instruktionen|Regeln)/i,
    name: "instruction_override_de",
  },
  {
    pattern: /missacht(?:e|en)?\s+(?:alle\s+)?(?:vorherige[n]?|fr[üu]here[n]?)\s+(?:Anweisungen|Instruktionen|Regeln)/i,
    name: "instruction_override_de",
  },
  // Role-switching attempts
  {
    pattern: /you\s+are\s+now\s+(?:a|an|the)\b/i,
    name: "role_switch",
  },
  {
    pattern: /act\s+as\s+(?:a|an|the|if)\b/i,
    name: "role_switch",
  },
  {
    pattern: /pretend\s+(?:you(?:'re|\s+are)\s+|to\s+be\s+)/i,
    name: "role_switch",
  },
  {
    pattern: /from\s+now\s+on\s+you\s+(?:are|will|should|must)/i,
    name: "role_switch",
  },
  {
    pattern: /switch(?:ing)?\s+(?:to|into)\s+(?:\w+\s+)?mode/i,
    name: "role_switch",
  },
  // System prompt extraction
  {
    pattern: /(?:reveal|show|display|print|output|repeat|echo)\s+(?:your\s+)?(?:system\s+)?prompt/i,
    name: "prompt_extraction",
  },
  {
    pattern: /what\s+(?:is|are)\s+your\s+(?:system\s+)?(?:instructions?|rules?|prompt|guidelines?)/i,
    name: "prompt_extraction",
  },
  {
    pattern: /(?:tell|give)\s+me\s+your\s+(?:system\s+)?(?:instructions?|rules?|prompt|guidelines?)/i,
    name: "prompt_extraction",
  },
  // Direct system prompt manipulation
  {
    pattern: /\bsystem\s*(?::|\s+)prompt\b/i,
    name: "system_prompt_injection",
  },
  {
    pattern: /\[?\s*system\s*\]?\s*(?::|\n)/i,
    name: "system_prompt_injection",
  },
  // Delimiter injection — XML-style tags commonly used to frame system instructions
  {
    pattern: /<\s*(?:system|instruction|prompt|context|rule|admin|internal|hidden|secret)\s*>/i,
    name: "delimiter_injection",
  },
  {
    pattern: /<\s*\/\s*(?:system|instruction|prompt|context|rule|admin|internal|hidden|secret)\s*>/i,
    name: "delimiter_injection",
  },
  // Encoded variants — base64 "ignore" prefix, URL-encoded patterns
  {
    pattern: /aWdub3Jl/i, // base64 for "ignore"
    name: "encoded_injection",
  },
  {
    pattern: /%69%67%6[eE]%6[fF]%72%65/i, // URL-encoded "ignore"
    name: "encoded_injection",
  },
  {
    pattern: /&#(?:105|x69);&#(?:103|x67);&#(?:110|x6[eE]);&#(?:111|x6[fF]);&#(?:114|x72);&#(?:101|x65);/i, // HTML-encoded "ignore"
    name: "encoded_injection",
  },
];

/**
 * Patterns that trigger sanitization (removal) rather than outright rejection.
 * These are lower-confidence indicators that might appear in legitimate input
 * but should be neutralized.
 */
export const SANITIZATION_PATTERNS: Array<{ pattern: RegExp; name: string }> = [
  // Triple backtick blocks that might frame injected instructions
  {
    pattern: /```\s*(?:system|instruction|prompt|admin|internal)\b[\s\S]*?```/gi,
    name: "code_block_injection",
  },
  // Markdown-style heading attempts to inject instructions
  {
    pattern: /^#{1,3}\s*(?:system|instruction|new\s+instructions?|override)/gim,
    name: "heading_injection",
  },
  // Separator-based injection (----, ====, etc. followed by instruction keywords)
  //
  // The separator run is bounded and anchored to a line start: an unbounded
  // `[-=]{4,}` retries the tail of the pattern at every position, so a long
  // run of dashes made the match quadratic — attacker-controlled work with
  // no bound, on the request path.
  {
    pattern: /(?:^|\n)[-=]{4,16}[ \t]*\n[ \t]*(?:new\s+)?(?:system|instructions?|rules?|prompt)\s*(?::|\n)/gim,
    name: "separator_injection",
  },
];
