import json
import subprocess
import sys
from pathlib import Path


def main():
    result = subprocess.run(
        [sys.executable, "process.py"],
        capture_output=True,
        text=True,
        check=False,
    )

    output_file = Path("results.json")
    if result.returncode != 0 or not output_file.exists():
        print(json.dumps({"passed": 0, "total": 4, "success": False}))
        sys.exit(1)

    payload = json.loads(output_file.read_text())
    checks = [
        isinstance(payload.get("total_revenue"), (int, float)),
        isinstance(payload.get("category_summary"), dict)
        and "Electronics" in payload["category_summary"],
        isinstance(payload.get("top_products"), list)
        and len(payload["top_products"]) == 3,
        isinstance(payload.get("monthly_breakdown"), dict)
        and "2024-01" in payload["monthly_breakdown"],
    ]

    passed = len([item for item in checks if item])
    print(json.dumps({"passed": passed, "total": len(checks), "success": passed == len(checks)}))
    sys.exit(0 if passed == len(checks) else 1)


if __name__ == "__main__":
    main()
