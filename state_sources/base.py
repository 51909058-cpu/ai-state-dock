"""Contract for a polling state source."""

from abc import ABC, abstractmethod
from http.client import HTTPConnection
from ipaddress import ip_address
import json
from urllib.parse import urlsplit


class StateSource(ABC):
    """Use a unique name and a no-argument constructor for automatic discovery."""

    name: str
    demo_only = False
    poll_interval: float | None = None

    @abstractmethod
    def poll(self) -> dict | None:
        """Return a current snapshot to renew it, or None when there is no fresh observation.

        The server supplies source from name. Only state is required in the dict.
        Unrefreshed states expire after three poll intervals, with a six-second minimum.
        Polls run in worker threads. Set timeouts on any I/O in this method.
        """


def read_local_json(url: str, token: str | None = None) -> dict:
    """Read a local application's JSON API without proxies or redirects."""
    target = urlsplit(url)
    host = target.hostname
    try:
        loopback = host == "localhost" or bool(host and ip_address(host).is_loopback)
    except ValueError:
        loopback = False
    if target.scheme != "http" or not loopback or target.username is not None:
        raise ValueError("status URL must be a loopback HTTP URL")

    headers = {"Accept": "application/json"}
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    path = target.path or "/"
    if target.query:
        path += "?" + target.query
    connection = HTTPConnection(host, target.port, timeout=1.0)
    try:
        connection.request("GET", path, headers=headers)
        with connection.getresponse() as response:
            if response.status != 200:
                raise ValueError(f"local status request returned HTTP {response.status}")
            limit = 512 * 1024
            data = response.read(limit + 1)
            if len(data) > limit:
                raise ValueError("local status response is too large")
    finally:
        connection.close()

    payload = json.loads(data)
    if not isinstance(payload, dict):
        raise ValueError("local status response must be a JSON object")
    return payload
