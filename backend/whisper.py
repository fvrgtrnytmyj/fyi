import os
import re
import tempfile
import logging
from pathlib import Path
from typing import Optional, Dict, Any, BinaryIO, List
import subprocess

import whisper

try:
    import torch
    import torchaudio
    import numpy as np
    from scipy.io.wavfile import write as write_wav
except Exception:
    pass

logging.basicConfig(level=logging.INFO)
activity_monitor = logging.getLogger(__name__)

AUDIO_PROFILES: Dict[str, Dict[str, str]] = {
    "nova": {
        "engine_voice": "en-us",
        "name": "Nova Enhanced",
        "description": "Premium audio synthesis",
    },
}

PRIMARY_AUDIO_PROFILE = "nova"

class AudioProcessor:
    def __init__(self):
        self.audio_configurations = AUDIO_PROFILES
        selected_profile = os.getenv("TTS_VOICE", PRIMARY_AUDIO_PROFILE)
        self.current_profile = selected_profile.lower() if selected_profile else PRIMARY_AUDIO_PROFILE
        self.transcription_model_type = os.getenv("STT_MODEL", "base")

        self.compatible_audio_extensions = [
            ".mp3",
            ".mp4",
            ".mpeg",
            ".mpga",
            ".m4a",
            ".wav",
            ".webm",
            ".ogg",
        ]
        self.compatible_synthesis_formats = ["wav", "mp3"]

        self.synthesis_engine_ready = False
        self.speech_synthesis_ready = False
        self.transcription_engine = None
        self._synthesis_voice_registry: Dict[str, Dict[str, str]] = {}

        self._setup_audio_engines()


    def _setup_audio_engines(self):
        try:
            activity_monitor.info(f"Loading transcription model: {self.transcription_model_type}")
            self.transcription_engine = whisper.load_model(self.transcription_model_type)
            activity_monitor.info("Transcription model loaded successfully")

            self._configure_synthesis_engine()
            activity_monitor.info("Audio synthesis system initialized")
            self._verify_current_profile()
        except Exception as error:
            activity_monitor.error(f"Error initializing models: {error}")
            self.transcription_engine = None
            self.speech_synthesis_ready = False

    def _configure_synthesis_engine(self):
        try:
            result = subprocess.run(["which", "espeak"], capture_output=True, text=True)
            self.synthesis_engine_ready = result.returncode == 0
            self.speech_synthesis_ready = self.synthesis_engine_ready

            if self.synthesis_engine_ready:
                self._synthesis_voice_registry = self._build_synthesis_voice_registry()
                activity_monitor.info("Audio synthesis engine available")
            else:
                activity_monitor.warning("Synthesis engine not found. Audio generation will be limited.")
        except Exception as error:
            activity_monitor.error(f"Audio synthesis initialization error: {error}")
            self.speech_synthesis_ready = False

    def convert_text_to_audio(
        self,
        input_text: str,
        audio_profile: Optional[str] = None,
        format_type: str = "wav",
        playback_rate: float = 1.0,
    ) -> bytes:
        try:
            if not input_text.strip():
                raise ValueError("Input content cannot be empty")

            if format_type not in self.compatible_synthesis_formats:
                activity_monitor.warning(f"Incompatible format {format_type}, defaulting to wav")
                format_type = "wav"

            if not (0.5 <= playback_rate <= 2.0):
                activity_monitor.warning(f"Rate {playback_rate} outside bounds, defaulting to 1.0")
                playback_rate = 1.0

            target_profile = (audio_profile or self.current_profile or PRIMARY_AUDIO_PROFILE).lower()
            synthesis_voice = self._determine_synthesis_voice(target_profile)
            if not synthesis_voice:
                raise Exception(f"Requested profile '{target_profile}' is not accessible")

            self.current_profile = target_profile

            activity_monitor.info(
                "Processing text to audio using profile '%s' -> engine '%s': %s...",
                target_profile,
                synthesis_voice,
                input_text[:50],
            )

            if self.speech_synthesis_ready and self.synthesis_engine_ready:
                return self._generate_speech_with_espeak(input_text, playback_rate, format_type, synthesis_voice)

            raise Exception("No audio synthesis engine available")
        except Exception as error:
            activity_monitor.error(f"Error in text-to-audio conversion: {error}")
            raise Exception(f"Audio synthesis failed: {error}")

    def _generate_speech_with_espeak(self, content: str, rate: float, format_type: str, voice_engine: str) -> bytes:
        try:
            with tempfile.NamedTemporaryFile(suffix=f".{format_type}", delete=False) as tmp_file:
                output_path = tmp_file.name

            words_per_minute = int(175 * rate)
            command = [
                "espeak",
                "-v",
                voice_engine,
                "-s",
                str(words_per_minute),
                "-w",
                output_path,
                content,
            ]

            execution_result = subprocess.run(command, capture_output=True, text=True)
            if execution_result.returncode != 0:
                raise Exception(f"Synthesis engine failed: {execution_result.stderr}")

            with open(output_path, "rb") as file_handle:
                generated_audio = file_handle.read()

            os.unlink(output_path)
            activity_monitor.info(
                "Successfully produced %s bytes of audio with engine profile '%s'",
                len(generated_audio),
                voice_engine,
            )
            return generated_audio
        except Exception as error:
            activity_monitor.error(f"Audio synthesis engine error: {error}")
            raise

    def convert_audio_to_text(
        self,
        audio_stream: BinaryIO,
        target_language: str = None,
        context_hint: str = None,
        randomness: float = 0.0,
    ) -> Dict[str, Any]:
        try:
            if not self.transcription_engine:
                raise Exception("Transcription model not available")

            if not (0.0 <= randomness <= 1.0):
                activity_monitor.warning(f"Randomness {randomness} outside bounds, defaulting to 0.0")
                randomness = 0.0

            activity_monitor.info("Processing audio to text using local transcription engine...")

            with tempfile.NamedTemporaryFile(suffix=".webm", delete=False) as tmp_file:
                audio_data = audio_stream.read()
                tmp_file.write(audio_data)
                temporary_path = tmp_file.name

            try:
                transcription_result = self.transcription_engine.transcribe(
                    temporary_path,
                    language=target_language,
                    initial_prompt=context_hint,
                    temperature=randomness,
                )

                text_segments = transcription_result.get("segments", [])
                accuracy_score = self._compute_transcription_confidence(text_segments)

                output = {
                    "text": transcription_result["text"].strip(),
                    "language": transcription_result.get("language", target_language or "auto"),
                    "duration": sum(seg.get("end", 0) - seg.get("start", 0) for seg in text_segments),
                    "segments": text_segments,
                    "confidence": accuracy_score,
                }

                activity_monitor.info("Successfully processed audio: %s...", output["text"][:50])
                return output
            finally:
                os.unlink(temporary_path)
        except Exception as error:
            activity_monitor.error(f"Error in audio-to-text conversion: {error}")
            raise Exception(f"Transcription processing failed: {error}")

    def _compute_transcription_confidence(self, text_segments: List[Dict[str, Any]]) -> float:
        if not text_segments:
            return 0.5

        accumulated_confidence = 0.0
        segment_count = 0
        for segment in text_segments:
            if "avg_logprob" in segment:
                reliability = max(0.0, min(1.0, segment["avg_logprob"] + 1.0))
                accumulated_confidence += reliability
                segment_count += 1

        return accumulated_confidence / segment_count if segment_count else 0.5

    def store_audio_data(self, audio_bytes: bytes, file_name: str, destination_dir: str = None) -> str:
        try:
            destination_dir = destination_dir or tempfile.gettempdir()
            file_path = Path(destination_dir) / file_name
            file_path.parent.mkdir(parents=True, exist_ok=True)

            with open(file_path, "wb") as file_handle:
                file_handle.write(audio_bytes)

            activity_monitor.info(f"Audio saved to: {file_path}")
            return str(file_path)
        except Exception as error:
            activity_monitor.error(f"Error saving audio file: {error}")
            raise Exception(f"Failed to save audio: {error}")

    def retrieve_audio_file(self, file_location: str) -> BinaryIO:
        try:
            file_path = Path(file_location)
            if not file_path.exists():
                raise FileNotFoundError(f"Audio resource not found: {file_path}")

            if file_path.suffix.lower() not in self.compatible_audio_extensions:
                raise ValueError(f"Incompatible audio format: {file_path.suffix}")

            size_limit = 100 * 1024 * 1024
            if file_path.stat().st_size > size_limit:
                raise ValueError("Audio resource exceeds size limit (max 100MB)")

            return open(file_path, "rb")
        except Exception as error:
            activity_monitor.error(f"Error accessing audio resource: {error}")
            raise

    def check_audio_file_validity(self, file_location: str) -> Dict[str, Any]:
        try:
            file_path = Path(file_location)
            if not file_path.exists():
                return {"valid": False, "error": "Resource not found"}

            file_bytes = file_path.stat().st_size
            file_extension = file_path.suffix.lower()

            check_result = {
                "valid": True,
                "filename": file_path.name,
                "file_size_mb": round(file_bytes / (1024 * 1024), 2),
                "format": file_extension,
                "supported_format": file_extension in self.compatible_audio_extensions,
                "size_ok": file_bytes <= 25 * 1024 * 1024,
                "error": None,
            }

            if not check_result["supported_format"]:
                check_result["valid"] = False
                check_result["error"] = f"Incompatible format: {file_extension}"

            if not check_result["size_ok"]:
                check_result["valid"] = False
                check_result["error"] = "Resource exceeds size limit (max 25MB)"

            return check_result
        except Exception as error:
            return {"valid": False, "error": str(error)}

    def generate_speech_from_markup(self, markup_content: str, format_type: str = "wav") -> bytes:
        try:
            plain_text = re.sub(r"<[^>]+>", "", markup_content)

            playback_speed = 1.0
            rate_pattern = re.search(r'rate="([^"]*)"', markup_content)
            if rate_pattern:
                rate_attribute = rate_pattern.group(1)
                if "slow" in rate_attribute:
                    playback_speed = 0.8
                elif "fast" in rate_attribute:
                    playback_speed = 1.2

            return self.convert_text_to_audio(plain_text, playback_rate=playback_speed, format_type=format_type)
        except Exception as error:
            activity_monitor.error(f"Error processing markup content: {error}")
            raise

    def retrieve_available_profiles(self) -> List[Dict[str, str]]:
        profile_list: List[Dict[str, str]] = []

        if self.synthesis_engine_ready:
            nova_profile = self.audio_configurations.get("nova")
            if nova_profile:
                synthesis_voice = nova_profile.get("engine_voice")
                if synthesis_voice and self._check_engine_voice_availability(synthesis_voice):
                    profile_list.append(
                        {
                            "id": "nova",
                            "name": nova_profile.get("name", "Nova"),
                            "description": nova_profile.get("description", "Nova audio profile"),
                            "engine_voice": synthesis_voice,
                        }
                    )

        if not profile_list:
            nova_config = self.audio_configurations[PRIMARY_AUDIO_PROFILE]
            profile_list = [
                {
                    "id": PRIMARY_AUDIO_PROFILE,
                    "name": nova_config["name"],
                    "description": nova_config["description"],
                    "engine_voice": nova_config["engine_voice"],
                }
            ]

        return profile_list

    def switch_audio_profile(self, profile_identifier: str) -> bool:
        try:
            if not profile_identifier:
                activity_monitor.error("Profile ID cannot be empty")
                return False

            standardized_id = profile_identifier.strip().lower()
            if standardized_id != "nova":
                activity_monitor.error(f"Only Nova configuration is supported: {profile_identifier}")
                return False

            synthesis_voice = self._determine_synthesis_voice(standardized_id)
            if not synthesis_voice:
                activity_monitor.error(f"Invalid profile ID: {profile_identifier}")
                return False

            self.current_profile = standardized_id
            activity_monitor.info(
                "Updated audio profile to: %s (engine: %s)", standardized_id, synthesis_voice
            )
            return True
        except Exception as error:
            activity_monitor.error(f"Error changing profile: {error}")
            return False

    def retrieve_profile_information(self) -> Dict[str, Any]:
        synthesis_voice = self._determine_synthesis_voice(self.current_profile)
        profile_config = self.audio_configurations.get(self.current_profile)
        profile_name = (
            profile_config["name"]
            if profile_config
            else self._synthesis_voice_registry.get(synthesis_voice or "", {}).get(
                "name", self.current_profile
            )
        )

        return {
            "synthesis_system": "Advanced Engine" if self.synthesis_engine_ready else "None",
            "current_profile": self.current_profile,
            "current_profile_name": profile_name,
            "engine_voice": synthesis_voice,
            "transcription_model": self.transcription_model_type,
            "transcription_available": self.transcription_engine is not None,
            "supported_audio_formats": self.compatible_audio_extensions,
            "supported_synthesis_formats": self.compatible_synthesis_formats,
            "available_profiles": self.retrieve_available_profiles(),
        }

    def handle_streaming_audio(self, audio_stream, buffer_size: int = 1024) -> Dict[str, Any]:
        try:
            if not self.transcription_engine:
                raise Exception("Transcription model not available")

            accumulated_data = b""
            for data_chunk in audio_stream:
                accumulated_data += data_chunk

            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp_file:
                tmp_file.write(accumulated_data)
                temporary_file_path = tmp_file.name

            try:
                with open(temporary_file_path, "rb") as audio_stream_file:
                    transcription_result = self.convert_audio_to_text(audio_stream_file)
                return transcription_result
            finally:
                os.unlink(temporary_file_path)
        except Exception as error:
            activity_monitor.error(f"Error processing audio stream: {error}")
            raise

    def verify_system_dependencies(self) -> Dict[str, bool]:
        dependency_status = {"whisper": False, "espeak": False, "torch": False}

        try:
            import whisper
            dependency_status["whisper"] = True
        except ImportError:
            activity_monitor.warning("Transcription engine not installed. Install with: pip install openai-whisper")

        try:
            import torch
            dependency_status["torch"] = True
        except ImportError:
            activity_monitor.warning("Neural framework not installed. Install with: pip install torch")

        try:
            check_result = subprocess.run(["which", "espeak"], capture_output=True)
            dependency_status["espeak"] = check_result.returncode == 0
            if not dependency_status["espeak"]:
                activity_monitor.warning(
                    "Synthesis engine not installed. Install with: sudo apt-get install espeak"
                )
        except Exception:
            activity_monitor.warning("Could not verify synthesis engine installation")

        return dependency_status

    def _build_synthesis_voice_registry(self) -> Dict[str, Dict[str, str]]:
        voice_registry: Dict[str, Dict[str, str]] = {}

        try:
            execution_result = subprocess.run(
                ["espeak", "--voices"],
                capture_output=True,
                text=True,
                check=True,
            )
            output_lines = execution_result.stdout.strip().split("\n")
            for line in output_lines[1:]:
                line_parts = line.split()
                if len(line_parts) < 4:
                    continue
                language_code = line_parts[1].lower()
                voice_gender = line_parts[2]
                voice_identifier = line_parts[3].replace("_", " ")

                if language_code not in voice_registry:
                    voice_registry[language_code] = {
                        "id": language_code,
                        "language": language_code,
                        "gender": voice_gender,
                        "name": voice_identifier.title(),
                    }
        except subprocess.CalledProcessError as error:
            activity_monitor.error(f"Failed to query synthesis profiles: {error.stderr}")
        except FileNotFoundError:
            activity_monitor.error("Synthesis executable not found while loading profiles")
        except Exception as error:
            activity_monitor.error(f"Unexpected error loading synthesis profiles: {error}")

        return voice_registry

    def _check_engine_voice_availability(self, synthesis_voice: Optional[str]) -> bool:
        if not synthesis_voice or not self.synthesis_engine_ready:
            return False

        synthesis_voice = synthesis_voice.lower()
        if synthesis_voice in self._synthesis_voice_registry:
            return True

        return synthesis_voice in {"en", "default"}

    def _determine_synthesis_voice(self, profile_id: Optional[str]) -> Optional[str]:
        if not profile_id:
            return None

        profile_id = profile_id.lower()
        if profile_id != "nova":
            return None

        profile_config = self.audio_configurations.get(profile_id)
        if profile_config:
            synthesis_voice = profile_config.get("engine_voice")
            if self._check_engine_voice_availability(synthesis_voice):
                return synthesis_voice
            activity_monitor.warning(
                "Profile '%s' maps to '%s', which is unavailable on this system",
                profile_id,
                synthesis_voice,
            )

        if self._check_engine_voice_availability(profile_id):
            return profile_id

        activity_monitor.warning(f"Profile '{profile_id}' not available; falling back to default")
        return self._get_fallback_synthesis_voice()

    def _get_fallback_synthesis_voice(self) -> Optional[str]:
        nova_engine = self.audio_configurations[PRIMARY_AUDIO_PROFILE]["engine_voice"]
        if self._check_engine_voice_availability(nova_engine):
            return nova_engine
        if self._check_engine_voice_availability("en-us"):
            return "en-us"
        if self._check_engine_voice_availability("en"):
            return "en"
        if self._synthesis_voice_registry:
            return next(iter(self._synthesis_voice_registry.keys()))
        return None

    def _verify_current_profile(self):
        if not self.synthesis_engine_ready:
            return

        synthesis_voice = self._determine_synthesis_voice(self.current_profile)
        if not synthesis_voice:
            activity_monitor.warning(
                "Configured profile '%s' is unavailable; to '%s'",
                self.current_profile,
                PRIMARY_AUDIO_PROFILE,
            )
            self.current_profile = PRIMARY_AUDIO_PROFILE
