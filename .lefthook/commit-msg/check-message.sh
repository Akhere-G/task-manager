#!/bin/sh

message=$(sed '/^# -* >8 -*$/,$d' "$1" | grep -v '^#')
subject=$(printf '%s\n' "$message" | sed -n '/./{p;q;}')

types='feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert'
conventional="^($types)(\([a-z0-9-]+\))?!?: [^ ].*"
git_generated='^(Merge |Revert "|fixup! |squash! |amend! )'

if ! printf '%s\n' "$subject" | grep -Eq "$conventional|$git_generated"; then
  echo "Commit subject is not a Conventional Commit with a lowercase scope:"
  echo "  $subject"
  echo "Expected: type(scope): summary, with type one of ${types}"
  exit 1
fi

ai_tools='claude|anthropic|openai|chatgpt|gpt|codex|copilot|cursor|gemini|aider|devin|llm'
attribution="^co-authored-by:.*($ai_tools)|generated (with|by)|🤖|(written|authored|created|assisted|made) (by|with)( the help of)? (an? )?($ai_tools|ai|assistant)"

if printf '%s\n' "$message" | grep -Eiq "$attribution"; then
  echo "Commit message credits an AI tool or assistant:"
  printf '%s\n' "$message" | grep -Ei "$attribution" | sed 's/^/  /'
  exit 1
fi
