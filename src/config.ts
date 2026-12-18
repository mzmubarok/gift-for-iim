const recipient = 'Iim'
const age = 21
const letterRevealTime = 5.5

export const experienceConfig = {
  recipient,
  age,
  audio: {
    src: 'audio/nina.mp3',
    // The initial T is at ~85.871 in this recording. Finish the ramp just before it.
    lyricCueSeconds: 85.85,
    volume: 0.7,
    fadeInSeconds: 0.02,
  },
  animation: {
    totalDuration: letterRevealTime,
    cameraApproachDuration: 1.8,
    ribbonStart: 0.6,
    ribbonEnd: 1.9,
    lidOpenStart: 2,
    lidOpenDuration: 0.7,
    portalEntryStart: 2.7,
    portalEntryEnd: 4.2,
    letterRevealEnd: letterRevealTime,
  },
  letter: {
    greeting: `Buat ${recipient},`,
    paragraphs: [
      `Selamat ulang tahun ke-${age}!`,
      'Semoga usia ini menjadi awal dari banyak hal indah dalam hidupmu. Mimpikanlah hal-hal besar, cobalah hal baru, dan melangkahlah sejauh yang kamu mau. Masih banyak kebahagiaan yang menantimu di depan sana.',
      'Nikmati setiap prosesnya. Rayakan setiap pencapaian, sekecil apa pun itu. Jangan lupa untuk selalu bangga pada dirimu sendiri.',
      'Jadilah seseorang yang membawa kebaikan bagi orang-orang di sekitarmu. Dalam mengejar impianmu, sisipkan juga niat untuk membahagiakan orang-orang yang kamu sayangi, terutama orang tua. Semoga dari niat-niat baik itu, Tuhan memudahkan setiap langkahmu.',
      `Selamat bertumbuh, ${recipient}. Kakak selalu mendoakan dan bangga padamu.`,
    ],
    quote: '“Tumbuh lebih baik, Cari panggilanmu”',
  },
}
