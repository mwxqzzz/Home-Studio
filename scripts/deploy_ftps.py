import ftplib
import os
from pathlib import Path
import ssl

host = os.environ["FTPS_HOST"]
username = os.environ["FTPS_USERNAME"]
password = os.environ["FTPS_PASSWORD"]
remote_dir = os.environ["FTPS_DIRECTORY"]
port = int(os.environ.get("FTPS_PORT", "21"))
if not all((host, username, password, remote_dir)) or not remote_dir.startswith("/"):
    raise SystemExit("Set all FTPS secrets and use an absolute FTPS_DIRECTORY.")

root = Path("build-site")
files = sorted(path for path in root.rglob("*") if path.is_file())
if not (root / "index.html").is_file() or not files:
    raise SystemExit("The site build is missing.")

context = ssl.create_default_context()
with ftplib.FTP_TLS(context=context, timeout=60) as ftp:
    ftp.connect(host, port)
    ftp.login(username, password)
    ftp.prot_p()
    ftp.cwd(remote_dir)
    base = ftp.pwd()
    for path in files:
        relative = path.relative_to(root)
        ftp.cwd(base)
        for directory in relative.parts[:-1]:
            try:
                ftp.cwd(directory)
            except ftplib.error_perm:
                ftp.mkd(directory)
                ftp.cwd(directory)
        with path.open("rb") as stream:
            ftp.storbinary("STOR " + relative.name, stream)
        print("Uploaded", relative.as_posix(), flush=True)
