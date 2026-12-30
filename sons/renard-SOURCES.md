# La voix du renard

Voix de synthèse inventée pour ce jeu : elle n'imite aucune personne réelle. Elle a été dessinée avec Qwen3-TTS 1.7B VoiceDesign, puis chaque phrase a été dite avec Qwen3-TTS 0.6B Base (Alibaba Cloud, licence Apache 2.0), à partir de `outils/voix-renard.wav`.

Pour refaire les phrases qui manquent : `pip install qwen-tts num2words soundfile`, puis `python outils/enregistrer-voix.py` à la racine du projet. Il faut aussi Node et ffmpeg.
