"""Start a fresh Gemini conversation in the running Antigravity app and wait for the answer file it writes."""

import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path


def app_home():
    return Path.home() / ".gemini" / "antigravity"


def service():
    """An Antigravity agent has both values in its own shell. Another host reads them from the app's record."""
    if os.environ.get("ANTIGRAVITY_LS_ADDRESS"):
        return {}
    records = sorted((app_home() / "daemon").glob("hub_*.json"), key=lambda path: path.stat().st_mtime)
    if not records:
        raise ValueError("Antigravity is not running. Open it, then retry")
    record = json.loads(records[-1].read_text(encoding="utf-8"))
    # The token stays in the child's environment. Never print it or pass it as an argument.
    return {"ANTIGRAVITY_LS_ADDRESS": f"127.0.0.1:{record['httpPort']}", "ANTIGRAVITY_CSRF_TOKEN": record["csrfToken"]}


def start(prompt, title):
    tool = app_home() / "bin" / "agentapi"
    if not tool.is_file():
        raise ValueError(f"{tool} is missing. Update Antigravity, then retry")
    done = subprocess.run([str(tool), "new-conversation", f"--title={title}", prompt], env={**os.environ, **service()},
                          capture_output=True, encoding="utf-8", errors="replace", timeout=120, stdin=subprocess.DEVNULL)
    try:
        reply = json.loads(done.stdout)
        return reply["response"]["newConversation"]["conversationId"]
    except (ValueError, KeyError, TypeError):
        raise ValueError(f"Antigravity started no conversation: {(done.stdout or done.stderr).strip()[:300]}") from None


def ask(prompt, answer, title):
    if os.path.lexists(answer):
        raise ValueError(f"{answer} already exists. Give each run its own answer file")
    return start(prompt.rstrip() + f"\n\nWrite the same answer with your file tool to {answer} and give it as your final answer.", title)


def wait_for(answer, seconds):
    """The conversation writes the file in one step, but read it only after its size holds still."""
    deadline, size = time.monotonic() + seconds, 0
    while time.monotonic() < deadline:
        current = answer.stat().st_size if answer.is_file() else 0
        if current and current == size:
            return True
        size = current
        time.sleep(2)
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prompt-file", type=Path, required=True, help="The same prompt that every host receives")
    parser.add_argument("--answer", type=Path, required=True, help="File that the conversation writes. It must not exist yet")
    parser.add_argument("--title", default="Qin Unity host acceptance")
    parser.add_argument("--timeout", type=int, default=600, help="Seconds to wait for the answer file")
    args = parser.parse_args()
    try:
        answer = args.answer.absolute()
        conversation = ask(args.prompt_file.read_text(encoding="utf-8"), answer, args.title)
        if not wait_for(answer, args.timeout):
            raise ValueError(f"Conversation {conversation} wrote no answer within {args.timeout} seconds")
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
        parser.exit(1, f"{error}\n")
    print(json.dumps({"conversation": conversation, "answer": str(answer)}))


if __name__ == "__main__":
    sys.exit(main())
