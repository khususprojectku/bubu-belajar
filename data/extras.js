/**
 * Data Tambahan Modular: Lemari Aksesori Bubu, Baca Kalimat (Karaoke), & Preset Lembar Kerja
 */
export const BUBU_ACCESSORIES = [
  { id: 'none', emoji: '🐻', nameId: 'Polos', nameEn: 'Classic', cost: 0, slot: 'top' },
  { id: 'flower', emoji: '🌸', nameId: 'Bunga Ceria', nameEn: 'Sunny Flower', cost: 3, slot: 'ear' },
  { id: 'ribbon', emoji: '🎀', nameId: 'Pita Merah', nameEn: 'Cute Ribbon', cost: 5, slot: 'top' },
  { id: 'party_hat', emoji: '🥳', nameId: 'Topi Pesta', nameEn: 'Party Hat', cost: 8, slot: 'top' },
  { id: 'star_glasses', emoji: '😎', nameId: 'Kacamata Keren', nameEn: 'Cool Shades', cost: 10, slot: 'badge' },
  { id: 'crown', emoji: '👑', nameId: 'Mahkota Emas', nameEn: 'Gold Crown', cost: 15, slot: 'top' },
  { id: 'wizard', emoji: '🎩', nameId: 'Topi Ajaib', nameEn: 'Magic Hat', cost: 20, slot: 'top' },
];

export const MINI_STORIES = {
  id: [
    { id: 'id1', emoji: '🍎', words: ['Bubu', 'suka', 'apel', 'merah.'] },
    { id: 'id2', emoji: '⚽', words: ['Ini', 'bola', 'warna', 'biru.'] },
    { id: 'id3', emoji: '🐱', words: ['Kucing', 'kecil', 'minum', 'susu.'] },
    { id: 'id4', emoji: '☀️', words: ['Matahari', 'pagi', 'sangat', 'cerah.'] },
    { id: 'id5', emoji: '📘', words: ['Adek', 'rajin', 'baca', 'buku.'] },
    { id: 'id6', emoji: '🐟', words: ['Ikan', 'berenang', 'di', 'air.'] },
  ],
  en: [
    { id: 'en1', emoji: '🍎', words: ['Bubu', 'likes', 'red', 'apples.'] },
    { id: 'en2', emoji: '⚽', words: ['This', 'is', 'a', 'blue', 'ball.'] },
    { id: 'en3', emoji: '🐱', words: ['The', 'cat', 'drinks', 'warm', 'milk.'] },
    { id: 'en4', emoji: '☀️', words: ['The', 'sun', 'is', 'so', 'bright.'] },
    { id: 'en5', emoji: '📘', words: ['I', 'love', 'to', 'read', 'books.'] },
    { id: 'en6', emoji: '🐟', words: ['Little', 'fish', 'swim', 'fast.'] },
  ],
};

export const WORKSHEET_PRESETS = [
  { id: 'ae', labelId: 'Huruf A–E', labelEn: 'Letters A–E', chars: ['A', 'B', 'C', 'D', 'E'] },
  { id: 'fj', labelId: 'Huruf F–J', labelEn: 'Letters F–J', chars: ['F', 'G', 'H', 'I', 'J'] },
  { id: 'ko', labelId: 'Huruf K–O', labelEn: 'Letters K–O', chars: ['K', 'L', 'M', 'N', 'O'] },
  { id: 'pt', labelId: 'Huruf P–T', labelEn: 'Letters P–T', chars: ['P', 'Q', 'R', 'S', 'T'] },
  { id: 'uz', labelId: 'Huruf U–Z', labelEn: 'Letters U–Z', chars: ['U', 'V', 'W', 'X', 'Y', 'Z'] },
  { id: 'num15', labelId: 'Angka 1–5', labelEn: 'Numbers 1–5', chars: ['1', '2', '3', '4', '5'] },
  { id: 'num60', labelId: 'Angka 6–0', labelEn: 'Numbers 6–0', chars: ['6', '7', '8', '9', '0'] },
];

/**
 * 3 Buku Cerita Bergambar Mini (Bilingual ID & EN) — masing-masing 4 halaman
 */
export const MINI_BOOKS = {
  id: [
    {
      id: 'bk_apel',
      title: 'Apel Merah Bubu',
      coverEmoji: '🍎',
      color: '#FF6B6B',
      pages: [
        { emoji: '🐻🌳', text: 'Bubu pergi ke taman. Ada pohon apel yang besar.' },
        { emoji: '🍎✨', text: 'Satu apel merah jatuh. Rasanya manis sekali!' },
        { emoji: '🐻🤝🐱', text: 'Bubu berbagi apel dengan Kucing. Mereka sangat senang.' },
        { emoji: '❤️🌟', text: 'Berbagi itu indah. Bubu dan teman tersenyum ceria.' },
      ],
    },
    {
      id: 'bk_bola',
      title: 'Bola Biru di Taman',
      coverEmoji: '⚽',
      color: '#3AA6F5',
      pages: [
        { emoji: '☀️⚽', text: 'Hari ini sangat cerah. Bubu membawa bola biru.' },
        { emoji: '🏃💨', text: 'Bola menggelinding cepat di atas rumput hijau.' },
        { emoji: '🦆⚽', text: 'Bebek kecil ikut menendang bola bersama Bubu.' },
        { emoji: '🎉🐻', text: 'Hore! Bermain bersama teman sangat seru.' },
      ],
    },
    {
      id: 'bk_tidur',
      title: 'Bubu Pergi Tidur',
      coverEmoji: '🌙',
      color: '#9D72E8',
      pages: [
        { emoji: '🌅🐻', text: 'Matahari mulai turun. Langit berubah menjadi sore.' },
        { emoji: '🦷💧', text: 'Bubu menyikat gigi dan mencuci kaki hingga bersih.' },
        { emoji: '📖🛏️', text: 'Bubu membaca satu cerita pendek di atas kasur.' },
        { emoji: '🌙😴', text: 'Selamat malam dunia. Bubu tidur dengan nyenyak.' },
      ],
    },
  ],
  en: [
    {
      id: 'bk_apel',
      title: "Bubu's Red Apple",
      coverEmoji: '🍎',
      color: '#FF6B6B',
      pages: [
        { emoji: '🐻🌳', text: 'Bubu visits the park. There is a big apple tree.' },
        { emoji: '🍎✨', text: 'One red apple falls down. It tastes so sweet!' },
        { emoji: '🐻🤝🐱', text: 'Bubu shares the apple with Cat. Both are happy.' },
        { emoji: '❤️🌟', text: 'Sharing is kind. Bubu and friends smile bright.' },
      ],
    },
    {
      id: 'bk_bola',
      title: 'Blue Ball at the Park',
      coverEmoji: '⚽',
      color: '#3AA6F5',
      pages: [
        { emoji: '☀️⚽', text: 'Today is sunny. Bubu brings a blue ball.' },
        { emoji: '🏃💨', text: 'The ball rolls fast across the green grass.' },
        { emoji: '🦆⚽', text: 'Little Duck kicks the ball with Bubu.' },
        { emoji: '🎉🐻', text: 'Hooray! Playing with friends is so fun.' },
      ],
    },
    {
      id: 'bk_tidur',
      title: 'Bubu Goes to Sleep',
      coverEmoji: '🌙',
      color: '#9D72E8',
      pages: [
        { emoji: '🌅🐻', text: 'The sun goes down. The sky turns cozy.' },
        { emoji: '🦷💧', text: 'Bubu brushes teeth and washes paws clean.' },
        { emoji: '📖🛏️', text: 'Bubu reads a short story in bed.' },
        { emoji: '🌙😴', text: 'Goodnight world. Bubu sleeps so peacefully.' },
      ],
    },
  ],
};
