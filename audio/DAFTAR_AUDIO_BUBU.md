# Daftar Audio Suara Kartun "Bubu" (Siap Diisi MP3)

Supaya suara **Bubu Belajar** terdengar **100% seperti kartun profesional** (konsisten di semua HP seperti Khan Academy Kids), berikut daftar file MP3 pendek yang bisa kamu buat nanti (pakai *voice talent* atau AI Voice berlisensi komersial).

## Struktur Folder
```text
audio/
├── id/
│   ├── letters/     # a.mp3 s.d. z.mp3
│   ├── syllables/   # ba.mp3, bi.mp3, bu.mp3, ...
│   ├── numbers/     # 1.mp3 s.d. 10.mp3
│   ├── praise/      # p1.mp3 .. p5.mp3
│   ├── retry/       # r1.mp3 .. r3.mp3
│   └── bubu/        # hello.mp3, sleepy.mp3, cheer.mp3
└── en/
    ├── letters/     # a.mp3 s.d. z.mp3
    ├── numbers/     # 1.mp3 s.d. 10.mp3
    ├── praise/      # p1.mp3 .. p5.mp3
    └── retry/       # r1.mp3 .. r3.mp3
```

## Contoh Kalimat Pujian & Penyemangat (Bahasa Indonesia)
- `p1.mp3`: *"Hebat sekali!"*
- `p2.mp3`: *"Wah, pintar banget!"*
- `p3.mp3`: *"Keren, tepat sekali!"*
- `p4.mp3`: *"Hore, kamu berhasil!"*
- `p5.mp3`: *"Luar biasa, lanjut yuk!"*
- `r1.mp3`: *"Hampir benar, yuk coba lagi!"*
- `r2.mp3`: *"Pelan-pelan ya, kamu pasti bisa!"*
- `r3.mp3`: *"Yuk kita coba sekali lagi!"*
- `sleepy.mp3`: *"Hoaam… Bubu sudah mengantuk. Yuk kita istirahat dulu ya!"*

## Contoh Kalimat (English)
- `p1.mp3`: *"Awesome job!"*
- `p2.mp3`: *"You are so smart!"*
- `p3.mp3`: *"Great work!"*
- `p4.mp3`: *"Hooray, you did it!"*
- `p5.mp3`: *"Wonderful, keep going!"*
- `r1.mp3`: *"Almost there, try again!"*
- `r2.mp3`: *"Take your time, you can do it!"*

## Cara Kerjanya
Mesin suara di `js/audio.js` **sudah otomatis memprioritaskan file MP3** (`audioSrc`) jika tersedia, dan memakai TTS perangkat (mengutamakan **Google Voice** dengan *pitch* kartun ceria) hanya sebagai cadangan.
