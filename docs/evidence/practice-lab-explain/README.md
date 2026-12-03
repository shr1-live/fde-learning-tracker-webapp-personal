# Practice lab: plain names and "How it works" (evidence)

Run against the page on a local dev server (port 5195; 5199 was already used by another project's server) and a separate vector-lab copy on port 8105 with sample documents loaded. Signed in as the dev tester.

What was proven (`results.txt`, 72 checks, 0 failing): each of the 9 Practice lab tabs and each of the 9 explanation sections (`?tab=explain#<id>`, scrolled into view), at 375 px and 1280 px, light and dark:
- axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa, best-practice): 0 violations
- no horizontal page scroll (scrollWidth not above the window width)
- no console or page errors

Screenshots: the 1280 px light view of every tab, plus one 375 px view of the "How it works" tab. All 72 screenshots are not kept here.

Not proven: a screen reader pass, real phones, tabs that need a model (Prompts and models, Recruitment matching, Structured output and tools) were checked only in their offline state (no Gemini key, no backend).
