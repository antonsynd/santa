"""Runs mlx_audio.server, with one gap filled in: the server accepts a `prompt` for
transcription but never passes it to Whisper, which calls it `initial_prompt`."""
import functools
import inspect

from mlx_audio import server
from mlx_audio.stt.models.whisper import whisper

original = whisper.Model.generate
signature = inspect.signature(original)


@functools.wraps(original)
def generate(self, audio, *, prompt=None, **kwargs):
    if prompt:
        kwargs["initial_prompt"] = prompt
    return original(self, audio, **kwargs)


extra = inspect.Parameter("prompt", inspect.Parameter.KEYWORD_ONLY, default=None)
params = list(signature.parameters.values())
at = len(params) - 1 if params[-1].kind is inspect.Parameter.VAR_KEYWORD else len(params)
generate.__signature__ = signature.replace(parameters=params[:at] + [extra] + params[at:])
whisper.Model.generate = generate


class BridgeOnly:
    """Only the bridge may ask for speech. Browsers always send an Origin with a request like
    this and the bridge never does, so this keeps out every web page, and sockets altogether."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "websocket":
            await send({"type": "websocket.close", "code": 1008})
        elif scope["type"] == "http" and any(k == b"origin" for k, _ in scope["headers"]):
            await send({"type": "http.response.start", "status": 403, "headers": []})
            await send({"type": "http.response.body", "body": b""})
        else:
            await self.app(scope, receive, send)


server.app.add_middleware(BridgeOnly)

if __name__ == "__main__":
    server.main()
