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

if __name__ == "__main__":
    server.main()
