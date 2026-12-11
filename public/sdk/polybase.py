"""PolyBase v1 read-only client. Store API keys in server-side environment variables."""
import json
import urllib.request
from urllib.parse import urlparse

class PolyBase:
    def __init__(self, base_url, api_key):
        parsed = urlparse(base_url)
        if parsed.scheme != 'https' and not (parsed.scheme == 'http' and parsed.hostname == 'localhost'):
            raise ValueError('HTTPS required')
        self.base_url = base_url.rstrip('/')
        self.api_key = api_key

    def query(self, query, variables=None):
        request = urllib.request.Request(
            self.base_url + '/api/public/v1/graphql',
            data=json.dumps({'query': query, 'variables': variables or {}}).encode(),
            headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + self.api_key},
            method='POST',
        )
        with urllib.request.urlopen(request, timeout=10) as response:
            result = json.load(response)
        if result.get('errors'):
            raise RuntimeError('; '.join(e['message'] for e in result['errors']))
        return result['data']
