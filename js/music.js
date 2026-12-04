const playlists = {
  ambient: ["music_1.mp3", "music_2.mp3", "music_3.mp3"],
  battle: ["music_battle_1.mp3", "music_battle_2.mp3"]
};

export class Music {
  constructor(settings) {
    this.settings = settings;
    this.audio = new Audio();
    this.audio.preload = "none";
    this.scene = "ambient";
    this.positions = { ambient: 0, battle: 0 };
    this.unavailable = new Set();
    this.audio.addEventListener("ended", () => {
      if (!this.audio.ended) return;
      this.positions[this.scene]++;
      this.update();
    });
    this.audio.addEventListener("error", () => {
      if (!this.audio.error || !this.audio.src) return;
      this.unavailable.add(this.audio.src);
      this.update();
    });
  }

  start() {
    this.started = true;
    this.update();
  }

  setBattle(inBattle) {
    const scene = inBattle ? "battle" : "ambient";
    if (this.scene === scene) return;
    this.scene = scene;
    this.update();
  }

  update() {
    this.audio.volume = this.settings.musicVolume / 100;
    if (!this.started || !this.settings.music || this.settings.musicVolume === 0) {
      this.audio.pause();
      return;
    }

    const playlist = playlists[this.scene];
    for (let offset = 0; offset < playlist.length; offset++) {
      const position = (this.positions[this.scene] + offset) % playlist.length;
      const url = new URL("../music/" + playlist[position], import.meta.url).href;
      if (this.unavailable.has(url)) continue;
      this.positions[this.scene] = position;
      if (this.audio.src !== url) {
        this.audio.pause();
        this.audio.src = url;
      }
      if (this.audio.paused) {
        // Browsers may require another user gesture before allowing playback.
        void this.audio.play().catch(() => {});
      }
      return;
    }
    this.audio.pause();
  }
}
