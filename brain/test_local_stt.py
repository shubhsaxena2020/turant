import unittest
from types import SimpleNamespace
from unittest.mock import patch

import local_stt


class SpeechLanguageTests(unittest.TestCase):
    def decode(self, langs, scores, texts):
        calls = []
        tokens = {f"<|{c}|>": i for i, c in enumerate(scores)}

        def generate(audio, cfg):
            available = [token[2:-2] for token in cfg.lang_to_id]
            lang = cfg.language[2:-2] if cfg.language else max(available, key=scores.get)
            calls.append(lang)
            return SimpleNamespace(texts=[texts[len(calls) - 1]], language=lang)

        pipe = SimpleNamespace(get_generation_config=lambda: SimpleNamespace(lang_to_id=tokens), generate=generate)
        with patch.object(local_stt, "pipe", pipe, create=True):
            result = local_stt.transcribe([], "auto", "", langs)
        return result, calls

    def test_corrects_out_of_set_winner_in_one_decode(self):
        scores = {"es": 9, "hi": 6, "en": 4}
        self.assertEqual(self.decode([], scores, ["hola"])[1], ["es"])
        self.assertEqual(self.decode(["en", "hi"], scores, ["हां"])[1], ["hi"])

    def test_keeps_in_set_winner(self):
        self.assertEqual(self.decode(["en", "hi"], {"en": 9, "hi": 4}, ["yes"])[1], ["en"])

    def test_forces_single_regional_language(self):
        self.assertEqual(self.decode(["ta"], {"en": 9, "ta": 1}, ["ஆம்"])[1], ["ta"])

    def test_urdu_script_is_reread_once_as_hindi(self):
        result, calls = self.decode(["en", "hi"], {"en": 9, "hi": 7}, ["روپے", "रुपये"])
        self.assertEqual(result, ("रुपये", "hi"))
        self.assertEqual(calls, ["en", "hi"])


if __name__ == "__main__":
    unittest.main()
