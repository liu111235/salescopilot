"""自动输入模拟脚本 — 模拟键盘逐字输入文本"""
import argparse
import time
import sys


def type_text(text: str, delay: float = 0.05, start_delay: float = 3.0,
              random_delay: bool = False):
    """模拟键盘逐字输入"""
    try:
        import pyautogui
    except ImportError:
        print("请先安装 pyautogui: pip install pyautogui")
        sys.exit(1)

    import random

    print(f"\n将在 {start_delay} 秒后开始输入...")
    print("请将光标放在目标输入框中！")
    print("按 Ctrl+C 取消\n")

    # 倒计时
    for i in range(int(start_delay), 0, -1):
        print(f"\r倒计时: {i} 秒...", end="", flush=True)
        time.sleep(1)
    print("\r开始输入！" + " " * 20)

    for char in text:
        pyautogui.typewrite(char, interval=0)
        if random_delay:
            time.sleep(random.uniform(0.02, delay))
        else:
            time.sleep(delay)

    print("\n输入完成！")


def type_from_file(filepath: str, delay: float = 0.05, start_delay: float = 3.0,
                   random_delay: bool = False, line_ending: str = "enter",
                   random_line: bool = False):
    """从文件读取文本并模拟输入"""
    try:
        import pyautogui
    except ImportError:
        print("请先安装 pyautogui: pip install pyautogui")
        sys.exit(1)

    import random

    with open(filepath, "r", encoding="utf-8") as f:
        lines = [line.rstrip("\n").rstrip("\r") for line in f.readlines()]

    # 过滤空行
    lines = [line for line in lines if line]

    if random_line:
        # 随机选择一行
        selected = random.choice(lines)
        print(f"\n从文件中随机选择了 1 行（共 {len(lines)} 行）")
        print(f"选中内容: {selected}")
        lines = [selected]
    else:
        print(f"\n已读取 {len(lines)} 行文本")

    print(f"将在 {start_delay} 秒后开始输入...")
    print("请将光标放在目标输入框中！")
    print("按 Ctrl+C 取消\n")

    for i in range(int(start_delay), 0, -1):
        print(f"\r倒计时: {i} 秒...", end="", flush=True)
        time.sleep(1)
    print("\r开始输入！" + " " * 20)

    for n, line in enumerate(lines):
        if len(lines) > 1:
            print(f"\r正在输入第 {n + 1}/{len(lines)} 行...", end="", flush=True)
        for char in line:
            pyautogui.typewrite(char, interval=0)
            if random_delay:
                time.sleep(random.uniform(0.02, delay))
            else:
                time.sleep(delay)
        if line_ending == "enter":
            pyautogui.press("enter")
            time.sleep(delay * 3)
        elif line_ending == "tab":
            pyautogui.press("tab")
            time.sleep(delay * 3)
        else:
            pyautogui.typewrite(line_ending)
            time.sleep(delay * 2)

    print("\n输入完成！")


def main():
    parser = argparse.ArgumentParser(
        description="自动输入模拟 — 模拟键盘逐字输入文本",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
示例:
  python auto_type.py "Hello World"                    直接输入文本
  python auto_type.py "Hello World" -d 0.1 -s 5        延迟0.1秒/字, 5秒倒计时
  python auto_type.py -f input.txt                      从文件逐行输入(每行结尾回车)
  python auto_type.py -f input.txt --line-ending tab    从文件逐行输入(每行结尾Tab)
  python auto_type.py -f input.txt --line-ending "\\n"  从文件输入(行尾仅换行符)
  python auto_type.py "text" --random                   随机延迟输入
  python auto_type.py -f 1.txt --random-line            从文件随机选一行输入
  python auto_type.py -f 1.txt --random-line -r         随机选一行+随机延迟输入
        """
    )

    parser.add_argument("text", nargs="?", help="要输入的文本")
    parser.add_argument("-f", "--file", help="从文件读取文本（逐行输入）")
    parser.add_argument("-d", "--delay", type=float, default=0.05,
                        help="每个字符间的延迟秒数（默认 0.05）")
    parser.add_argument("-s", "--start-delay", type=float, default=3.0,
                        help="开始前的倒计时秒数（默认 3）")
    parser.add_argument("-r", "--random", action="store_true",
                        help="使用随机延迟（0.02 到 delay 之间）")
    parser.add_argument("--line-ending", default="enter",
                        choices=["enter", "tab", "none"],
                        help="文件模式下每行结尾的按键（默认 enter）")
    parser.add_argument("--random-line", action="store_true",
                        help="文件模式下随机选择一行输入（默认读取全部行）")

    args = parser.parse_args()

    if not args.text and not args.file:
        parser.print_help()
        sys.exit(1)

    if args.file:
        ending = None if args.line_ending == "none" else args.line_ending
        type_from_file(args.file, args.delay, args.start_delay,
                       args.random, ending, args.random_line)
    else:
        type_text(args.text, args.delay, args.start_delay, args.random)


if __name__ == "__main__":
    main()
