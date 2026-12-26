import os
import pty
import selectors
import signal
import subprocess
import sys
import termios


def main() -> int:
    if len(sys.argv) < 2:
        sys.stderr.write("Usage: pty_wrapper.py <command> [args...]\n")
        return 2

    master_fd, slave_fd = pty.openpty()

    # Keep echo ON so interactive input prints cleanly inline right after prompts,
    # and turn off ONLCR so output uses clean '\n' line endings.
    try:
        attrs = termios.tcgetattr(slave_fd)
        attrs[1] = attrs[1] & ~termios.ONLCR
        attrs[3] = (attrs[3] | termios.ECHO | termios.ICANON) & ~termios.ECHOCTL
        termios.tcsetattr(slave_fd, termios.TCSANOW, attrs)
    except Exception:
        pass

    proc = subprocess.Popen(
        sys.argv[1:],
        stdin=slave_fd,
        stdout=slave_fd,
        stderr=slave_fd,
        close_fds=True,
        preexec_fn=os.setsid,
    )
    os.close(slave_fd)

    def kill_child(_signum, _frame):
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except OSError:
            pass
        os._exit(137)

    signal.signal(signal.SIGTERM, kill_child)
    signal.signal(signal.SIGINT, kill_child)

    sel = selectors.DefaultSelector()
    os.set_blocking(master_fd, False)
    stdin_fd = sys.stdin.fileno()
    os.set_blocking(stdin_fd, False)
    stdout_fd = sys.stdout.fileno()

    sel.register(master_fd, selectors.EVENT_READ, "pty")
    sel.register(stdin_fd, selectors.EVENT_READ, "stdin")

    pty_open = True
    stdin_open = True

    def write_all(fd: int, data: bytes) -> None:
        view = memoryview(data)
        total = 0
        while total < len(data):
            try:
                written = os.write(fd, view[total:])
                if written <= 0:
                    break
                total += written
            except BlockingIOError:
                continue
            except OSError:
                break

    try:
        while pty_open:
            events = sel.select(timeout=0.05)
            for key, _ in events:
                if key.data == "pty":
                    try:
                        chunk = os.read(master_fd, 4096)
                    except OSError:
                        chunk = b""
                    if not chunk:
                        pty_open = False
                        try:
                            sel.unregister(master_fd)
                        except Exception:
                            pass
                        break
                    write_all(stdout_fd, chunk)
                elif key.data == "stdin":
                    try:
                        data = os.read(stdin_fd, 4096)
                    except OSError:
                        data = b""
                    if not data:
                        stdin_open = False
                        try:
                            sel.unregister(stdin_fd)
                        except Exception:
                            pass
                        # Send EOF (Ctrl-D) in canonical mode so waiting reads unblock.
                        try:
                            os.write(master_fd, b"\x04")
                        except OSError:
                            pass
                    else:
                        try:
                            os.write(master_fd, data)
                        except OSError:
                            pass
            if proc.poll() is not None and not events:
                # Drain any remaining bytes from PTY before exiting.
                while True:
                    try:
                        tail = os.read(master_fd, 4096)
                    except OSError:
                        break
                    if not tail:
                        break
                    write_all(stdout_fd, tail)
                break
    finally:
        try:
            sel.close()
        except Exception:
            pass
        try:
            os.close(master_fd)
        except OSError:
            pass

    code = proc.wait()
    if code < 0:
        return 128 + abs(code)
    return code


if __name__ == "__main__":
    raise SystemExit(main())
