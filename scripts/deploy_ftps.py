import ftplib
import hashlib
import os
from pathlib import Path
import ssl
import urllib.request
from uuid import uuid4

host = os.environ["FTPS_HOST"]
username = os.environ["FTPS_USERNAME"]
password = os.environ["FTPS_PASSWORD"]
remote_dir = os.environ["FTPS_DIRECTORY"]
port = int(os.environ.get("FTPS_PORT", "21"))
if not all((host, username, password, remote_dir)) or not remote_dir.startswith("/"):
    raise SystemExit("Set all FTPS secrets and use an absolute FTPS_DIRECTORY.")
if host.lower() != "vh173.hoster.by":
    raise SystemExit("FTPS host changed; verify its certificate before deploying.")

root = Path("build-site")
files = sorted(
    (path for path in root.rglob("*") if path.is_file()),
    key=lambda path: (path.suffix == ".html", path == root / "index.html", path),
)
if not (root / "index.html").is_file() or not files:
    raise SystemExit("The site build is missing.")

# A self-signed certificate is acceptable only as an explicit trust anchor.
# Verify the hostname, certificate validity, and exact certificate on each
# connection. Never fetch a replacement certificate during deployment.
certificate = Path(__file__).with_name("hoster-ftps.pem")
expected_certificate = ssl.PEM_cert_to_DER_cert(certificate.read_text(encoding="ascii"))
context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
context.minimum_version = ssl.TLSVersion.TLSv1_2
context.load_verify_locations(cafile=str(certificate))


def verify_peer(sock):
    if sock.getpeercert(binary_form=True) != expected_certificate:
        raise ssl.SSLCertVerificationError("Unexpected FTPS certificate")


class VerifiedFTP(ftplib.FTP_TLS):
    def ntransfercmd(self, cmd, rest=None):
        # Hoster's FTPS server expects TLS session reuse on data connections.
        conn, size = ftplib.FTP.ntransfercmd(self, cmd, rest)
        try:
            conn = self.context.wrap_socket(
                conn, server_hostname=self.host, session=self.sock.session
            )
            verify_peer(conn)
        except Exception:
            conn.close()
            raise
        return conn, size


with VerifiedFTP(context=context, timeout=60) as ftp:
    ftp.connect(host, port)
    ftp.auth()
    verify_peer(ftp.sock)
    ftp.login(username, password)
    ftp.prot_p()
    ftp.cwd(remote_dir)
    base = ftp.pwd()

    # Confirm that the configured FTP directory is the live site's document root
    # before allowing any writes.
    remote_index = hashlib.sha256()
    ftp.retrbinary("RETR index.html", remote_index.update)
    request = urllib.request.Request(
        "https://home-studio.by/index.html?deploy-check=" + uuid4().hex,
        headers={"Cache-Control": "no-cache", "Accept-Encoding": "identity"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        public_index = hashlib.sha256(response.read()).digest()
    if remote_index.digest() != public_index:
        raise SystemExit("FTPS directory does not match the live site; deployment stopped. "
                         f"FTP SHA-256={remote_index.hexdigest()}; HTTPS SHA-256={public_index.hex()}")
    print("Verified FTPS server, login, protected data connection and live directory.", flush=True)
    if os.environ.get("FTPS_CHECK_ONLY") == "1":
        raise SystemExit(0)

    for path in files:
        relative = path.relative_to(root)
        ftp.cwd(base)
        for directory in relative.parts[:-1]:
            try:
                ftp.cwd(directory)
            except ftplib.error_perm:
                ftp.mkd(directory)
                ftp.cwd(directory)
        temporary = ".hoster-deploy-" + uuid4().hex + ".tmp"
        try:
            with path.open("rb") as stream:
                ftp.storbinary("STOR " + temporary, stream)
            if ftp.size(temporary) != path.stat().st_size:
                raise RuntimeError("Uploaded file size mismatch")
            ftp.rename(temporary, relative.name)
        except Exception:
            try:
                ftp.delete(temporary)
            except ftplib.all_errors:
                pass
            raise
        print("Uploaded", relative.as_posix(), flush=True)
