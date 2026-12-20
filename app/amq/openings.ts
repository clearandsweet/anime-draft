import type { Opening } from "../lib/openingQuiz";

// OP1 audio basenames and credits from the corresponding public title pages
// at https://animethemes.moe/anime/{sourceSlug}. Keep the original quiz slugs
// for old clients and guesses. Only metadata is included here.
export const openings: Opening[] = [
  {
    slug: "shingeki_no_kyojin", title: "Attack on Titan",
    aliases: ["AOT", "SNK", "進撃の巨人"], hint: "Action / Drama",
    file: "ShingekiNoKyojin-OP1.ogg", song: "Guren no Yumiya", sourceSlug: "shingeki_no_kyojin",
  },
  {
    slug: "kimetsu_no_yaiba", title: "Demon Slayer",
    aliases: ["KNY", "鬼滅の刃"], hint: "Action / Fantasy",
    file: "KimetsuNoYaiba-OP1-NCBD1080.ogg", song: "Gurenge", sourceSlug: "kimetsu_no_yaiba",
  },
  {
    slug: "boku_no_hero_academia", title: "My Hero Academia",
    aliases: ["MHA", "BNHA", "僕のヒーローアカデミア"], hint: "Superhero / Shonen",
    file: "BokuNoHeroAcademia-OP1-NCBD1080.ogg", song: "The Day", sourceSlug: "boku_no_hero_academia",
  },
  {
    slug: "death_note", title: "Death Note",
    aliases: ["デスノート"], hint: "Thriller / Psychological",
    file: "DeathNote-OP1.ogg", song: "THE WORLD", sourceSlug: "death_note",
  },
  {
    slug: "fullmetal_alchemist_brotherhood", title: "Fullmetal Alchemist Brotherhood",
    aliases: ["Fullmetal Alchemist", "FMAB", "FMA Brotherhood", "Hagane no Renkinjutsushi", "鋼の錬金術師"], hint: "Action / Adventure",
    file: "FullmetalAlchemistBrotherhood-OP1.ogg", song: "again", sourceSlug: "fullmetal_alchemist_brotherhood",
  },
  {
    slug: "sword_art_online", title: "Sword Art Online",
    aliases: ["SAO", "ソードアートオンライン"], hint: "Isekai / Action",
    file: "SwordArtOnline-OP1.ogg", song: "crossing field", sourceSlug: "sword_art_online",
  },
  {
    slug: "steins_gate", title: "Steins;Gate",
    aliases: ["シュタインズゲート"], hint: "Sci-Fi / Thriller",
    file: "SteinsGate-OP1.ogg", song: "Hacking to the Gate", sourceSlug: "steinsgate",
  },
  {
    slug: "code_geass_hangyaku_no_lelouch", title: "Code Geass",
    aliases: ["Code Geass Lelouch of the Rebellion", "コードギアス"], hint: "Mecha / Political",
    file: "CodeGeass-OP1.ogg", song: "COLORS", sourceSlug: "code_geass_hangyaku_no_lelouch",
  },
  {
    slug: "cowboy_bebop", title: "Cowboy Bebop",
    aliases: ["カウボーイビバップ"], hint: "Sci-Fi / Noir",
    file: "CowboyBebop-OP1.ogg", song: "Tank!", sourceSlug: "cowboy_bebop",
  },
  {
    slug: "neon_genesis_evangelion", title: "Neon Genesis Evangelion",
    aliases: ["Evangelion", "NGE", "Shinseiki Evangelion", "新世紀エヴァンゲリオン"], hint: "Mecha / Psychological",
    file: "NeonGenesisEvangelion-OP1.ogg", song: "Zankoku na Tenshi no Thesis", sourceSlug: "neon_genesis_evangelion",
  },
  {
    slug: "hunter_x_hunter_2011", title: "Hunter × Hunter (2011)",
    aliases: ["Hunter x Hunter", "Hunter Hunter", "HxH"], hint: "Adventure / Shonen",
    file: "HunterHunter2011-OP1.ogg", song: "departure!", sourceSlug: "hunter_x_hunter_2011",
  },
  {
    slug: "one_punch_man", title: "One Punch Man",
    aliases: ["OPM", "ワンパンマン"], hint: "Action / Comedy",
    file: "OnePunchMan-OP1.ogg", song: "THE HERO !! ~Okoreru Kobushi ni Hi wo Tsukero~", sourceSlug: "one_punch_man",
  },
  {
    slug: "re_zero_kara_hajimeru_isekai_seikatsu", title: "Re:Zero",
    aliases: ["Re Zero Starting Life in Another World"], hint: "Isekai / Drama",
    file: "ReZero-OP1.ogg", song: "Redo", sourceSlug: "rezero_kara_hajimeru_isekai_seikatsu",
  },
  {
    slug: "no_game_no_life", title: "No Game No Life",
    aliases: ["NGNL"], hint: "Isekai / Game",
    file: "NoGameNoLife-OP1.ogg", song: "This game", sourceSlug: "no_game_no_life",
  },
  {
    slug: "naruto", title: "Naruto",
    aliases: ["ナルト"], hint: "Ninja / Adventure",
    file: "Naruto-OP1.ogg", song: "R★O★C★K★S", sourceSlug: "naruto",
  },
  {
    slug: "violet_evergarden", title: "Violet Evergarden",
    aliases: ["ヴァイオレットエヴァーガーデン"], hint: "Drama / Fantasy",
    file: "VioletEvergarden-OP1-NCBD1080.ogg", song: "Sincerely", sourceSlug: "violet_evergarden",
  },
  {
    slug: "your_lie_in_april", title: "Your Lie in April",
    aliases: ["Shigatsu wa Kimi no Uso", "KimiUso", "四月は君の嘘"], hint: "Music / Romance / Drama",
    file: "KimiUso-OP1.ogg", song: "Hikaru nara", sourceSlug: "shigatsu_wa_kimi_no_uso",
  },
  {
    slug: "trigun", title: "Trigun",
    aliases: ["トライガン"], hint: "Sci-Fi / Western",
    file: "Trigun-OP1.ogg", song: "H.T.", sourceSlug: "trigun",
  },
  {
    slug: "bleach", title: "Bleach",
    aliases: ["ブリーチ"], hint: "Action / Shonen",
    file: "Bleach-OP1.ogg", song: "*~Asterisk", sourceSlug: "bleach",
  },
  {
    slug: "dragon_ball_z", title: "Dragon Ball Z",
    aliases: ["DBZ"], hint: "Action / Shonen",
    file: "DragonBallZ-OP1-NCBD1080.ogg", song: "Cha-La Head-Cha-La", sourceSlug: "dragon_ball_z",
  },
  {
    slug: "one_piece", title: "One Piece",
    aliases: ["ワンピース"], hint: "Adventure / Shonen",
    file: "OnePiece-OP1-NCDVD480.ogg", song: "We Are!", sourceSlug: "one_piece",
  },
  {
    slug: "mob_psycho_100", title: "Mob Psycho 100",
    aliases: ["Mob Psycho", "MP100", "モブサイコ100"], hint: "Supernatural / Comedy",
    file: "MobPsycho100-OP1-BD1080.ogg", song: "99", sourceSlug: "mob_psycho_100",
  },
  {
    slug: "jujutsu_kaisen", title: "Jujutsu Kaisen",
    aliases: ["JJK", "呪術廻戦"], hint: "Supernatural / Action",
    file: "JujutsuKaisen-OP1-NCBD1080.ogg", song: "Kaikai Kitan", sourceSlug: "jujutsu_kaisen",
  },
  {
    slug: "chainsaw_man", title: "Chainsaw Man",
    aliases: ["CSM", "チェンソーマン"], hint: "Action / Horror",
    file: "ChainsawMan-OP1-NCBD1080.ogg", song: "KICK BACK", sourceSlug: "chainsaw_man",
  },
  {
    slug: "spy_x_family", title: "Spy × Family",
    aliases: ["Spy Family"], hint: "Comedy / Action",
    file: "SpyXFamily-OP1.ogg", song: "Mixed Nuts", sourceSlug: "spy_x_family",
  },
  {
    slug: "bishoujo_senshi_sailor_moon", title: "Sailor Moon",
    aliases: ["Pretty Guardian Sailor Moon", "美少女戦士セーラームーン"], hint: "Magical Girl / Action",
    file: "SailorMoon-OP1.ogg", song: "Moonlight Densetsu", sourceSlug: "bishoujo_senshi_sailor_moon",
  },
  {
    slug: "cardcaptor_sakura", title: "Cardcaptor Sakura",
    aliases: ["Cardcaptors", "CCS", "カードキャプターさくら"], hint: "Magical Girl / Fantasy",
    file: "CardcaptorSakura-OP1.ogg", song: "Catch You Catch Me", sourceSlug: "cardcaptor_sakura",
  },
  {
    slug: "mahou_shoujo_madoka_magica", title: "Puella Magi Madoka Magica",
    aliases: ["Madoka Magica", "Madoka", "PMMM", "魔法少女まどかマギカ"], hint: "Magical Girl / Psychological",
    file: "MadokaMagica-OP1-NCBD1080.ogg", song: "Connect", sourceSlug: "mahou_shoujo_madokamagica",
  },
  {
    slug: "shoujo_kakumei_utena", title: "Revolutionary Girl Utena",
    aliases: ["Utena", "少女革命ウテナ"], hint: "Magical Girl / Surreal",
    file: "ShoujoKakumeiUtena-OP1.ogg", song: "Rinbu - revolution", sourceSlug: "shoujo_kakumei_utena",
  },
  {
    slug: "mahou_shoujo_lyrical_nanoha", title: "Magical Girl Lyrical Nanoha",
    aliases: ["Lyrical Nanoha", "Nanoha"], hint: "Magical Girl / Action",
    file: "Nanoha-OP1.ogg", song: "Innocent Starter", sourceSlug: "mahou_shoujo_lyrical_nanoha",
  },
  {
    slug: "ojamajo_doremi", title: "Ojamajo Doremi",
    aliases: ["Magical DoReMi", "おジャ魔女どれみ"], hint: "Magical Girl / Kids",
    file: "OjamajoDoremi-OP1.ogg", song: "Ojamajo Carnival!!", sourceSlug: "ojamajo_doremi",
  },
  {
    slug: "tokyo_mew_mew", title: "Tokyo Mew Mew",
    aliases: ["Mew Mew Power", "東京ミュウミュウ"], hint: "Magical Girl / Action",
    file: "TokyoMewMew-OP1.ogg", song: "My Sweet Heart", sourceSlug: "tokyo_mew_mew",
  },
  {
    slug: "heartcatch_precure", title: "HeartCatch PreCure!",
    aliases: ["Heartcatch Pretty Cure", "Heartcatch"], hint: "Magical Girl / Action",
    file: "HeartcatchPrecure-OP1.ogg", song: "Alright! Heartcatch Precure!", sourceSlug: "heartcatch_precure",
  },
  {
    slug: "yuki_yuna_wa_yusha_de_aru", title: "Yuki Yuna Is a Hero",
    aliases: ["Yuuki Yuuna wa Yuusha de Aru", "YuYuYu"], hint: "Magical Girl / Drama",
    file: "YuukiYuuna-OP1.ogg", song: "Hoshi to Hana", sourceSlug: "yuuki_yuuna_wa_yuusha_de_aru",
  },
  {
    slug: "flip_flappers", title: "Flip Flappers",
    aliases: ["フリップフラッパーズ"], hint: "Magical Girl / Adventure",
    file: "FlipFlappers-OP1-NCBD1080.ogg", song: "Serendipity", sourceSlug: "flip_flappers",
  },
  {
    slug: "k_on", title: "K-On!",
    aliases: ["けいおん"], hint: "Slice of Life / Music",
    file: "KOn-OP1.ogg", song: "Cagayake! GIRLS", sourceSlug: "k_on",
  },
  {
    slug: "non_non_biyori", title: "Non Non Biyori",
    aliases: ["のんのんびより"], hint: "Slice of Life / Rural",
    file: "NonNonBiyori-OP1-NCBD1080.ogg", song: "Nanairo Biyori", sourceSlug: "non_non_biyori",
  },
  {
    slug: "barakamon", title: "Barakamon",
    aliases: ["ばらかもん"], hint: "Slice of Life / Comedy",
    file: "Barakamon-OP1.ogg", song: "Rashisa", sourceSlug: "barakamon",
  },
  {
    slug: "yuru_camp", title: "Laid-Back Camp",
    aliases: ["ゆるキャン"], hint: "Slice of Life / Outdoors",
    file: "YuruCamp-OP1-BD1080.ogg", song: "SHINY DAYS", sourceSlug: "yuru_camp",
  },
  {
    slug: "azumanga_daioh", title: "Azumanga Daioh",
    aliases: ["Azumanga Daio", "あずまんが大王"], hint: "Slice of Life / Comedy",
    file: "AzumangaDaioh-OP1.ogg", song: "Soramimi Cake", sourceSlug: "azumanga_daioh",
  },
  {
    slug: "lucky_star", title: "Lucky Star",
    aliases: ["らきすた"], hint: "Slice of Life / Comedy",
    file: "LuckyStar-OP1.ogg", song: "Motteke! Sailor Fuku", sourceSlug: "luckystar",
  },
  {
    slug: "hyouka", title: "Hyouka",
    aliases: ["Hyoka", "氷菓"], hint: "Slice of Life / Mystery",
    file: "Hyouka-OP1.ogg", song: "Yasashisa no Riyuu", sourceSlug: "hyouka",
  },
  {
    slug: "nichijou", title: "Nichijou",
    aliases: ["Nichijo", "My Ordinary Life", "日常"], hint: "Slice of Life / Absurdist Comedy",
    file: "Nichijou-OP1.ogg", song: "Hyadain no Kakakata☆Kataomoi - C", sourceSlug: "nichijou",
  },
  {
    slug: "tamako_market", title: "Tamako Market",
    aliases: ["たまこまーけっと"], hint: "Slice of Life / Fantasy",
    file: "TamakoMarket-OP1-NCBD1080.ogg", song: "Dramatic Market Ride", sourceSlug: "tamako_market",
  },
  {
    slug: "a_silent_voice", title: "A Silent Voice",
    aliases: ["Koe no Katachi", "聲の形"], hint: "Drama / Slice of Life",
    file: "KoeNoKatachi-OP1.ogg", song: "My Generation", sourceSlug: "koe_no_katachi",
  },
  {
    slug: "mushishi", title: "Mushishi",
    aliases: ["蟲師"], hint: "Slice of Life / Supernatural",
    file: "Mushishi-OP1-NCBD1080.ogg", song: "The Sore Feet Song", sourceSlug: "mushishi",
  },
  {
    slug: "aria_the_animation", title: "Aria the Animation",
    aliases: ["Aria"], hint: "Slice of Life / Sci-Fi",
    file: "AriaTheAnimation-OP1.ogg", song: "Undine", sourceSlug: "aria_the_animation",
  },
  {
    slug: "shirokuma_cafe", title: "Polar Bear Cafe",
    aliases: ["しろくまカフェ"], hint: "Slice of Life / Comedy",
    file: "ShirokumaCafe-OP1.ogg", song: "Boku ni Invitation", sourceSlug: "shirokuma_cafe",
  },
  {
    slug: "toradora", title: "Toradora!",
    aliases: ["とらドラ"], hint: "Romance / Comedy",
    file: "Toradora-OP1.ogg", song: "Pre-Parade", sourceSlug: "toradora",
  },
  {
    slug: "clannad", title: "Clannad",
    aliases: ["クラナド"], hint: "Romance / Drama",
    file: "Clannad-OP1.ogg", song: "Megumeru ~cuckool mix 2007~", sourceSlug: "clannad",
  },
  {
    slug: "fruits_basket_1st_season", title: "Fruits Basket (2019)",
    aliases: ["Fruits Basket", "Furuba", "フルーツバスケット"], hint: "Romance / Drama",
    file: "FruitsBasket2019-OP1-NCBD1080.ogg", song: "Again", sourceSlug: "fruits_basket_2019",
  },
  {
    slug: "ouran_koukou_host_club", title: "Ouran High School Host Club",
    aliases: ["Ouran Host Club", "Ouran", "OHSHC", "桜蘭高校ホスト部"], hint: "Romance / Comedy",
    file: "OuranKoukouHostClub-OP1.ogg", song: "Sakura Kiss", sourceSlug: "ouran_koukou_host_club",
  },
  {
    slug: "kimi_ni_todoke", title: "Kimi ni Todoke",
    aliases: ["From Me to You", "君に届け"], hint: "Romance / Drama",
    file: "KimiNiTodoke-OP1.ogg", song: "Kimi ni Todoke", sourceSlug: "kimi_ni_todoke",
  },
  {
    slug: "kaichou_wa_maid_sama", title: "Maid Sama!",
    aliases: [], hint: "Romance / Comedy",
    file: "KaichouWaMaidSama-OP1.ogg", song: "My Secret", sourceSlug: "kaichou_wa_maid_sama",
  },
  {
    slug: "ore_monogatari", title: "My Love Story!!",
    aliases: ["俺物語"], hint: "Romance / Comedy",
    file: "OreMonogatari-OP1.ogg", song: "Miraikei Answer", sourceSlug: "ore_monogatari",
  },
  {
    slug: "chuunibyou_demo_koi_ga_shitai", title: "Love, Chunibyo & Other Delusions!",
    aliases: ["Chuunibyou", "Chunibyo"], hint: "Romance / Comedy",
    file: "Chuunibyou-OP1.ogg", song: "Sparkling Daydream", sourceSlug: "chuunibyou_demo_koi_ga_shitai",
  },
  {
    slug: "nisekoi", title: "Nisekoi",
    aliases: ["False Love", "ニセコイ"], hint: "Romance / Comedy",
    file: "Nisekoi-OP1.ogg", song: "CLICK", sourceSlug: "nisekoi",
  },
  {
    slug: "horimiya", title: "Horimiya",
    aliases: ["ホリミヤ"], hint: "Romance / Slice of Life",
    file: "Horimiya-OP1-BD1080.ogg", song: "Iro Kousui", sourceSlug: "horimiya",
  },
  {
    slug: "kaguya_sama_wa_kokurasetai_tensai_tachi_no_renai_zunousen", title: "Kaguya-sama: Love Is War",
    aliases: ["Kaguya Sama", "Love is War", "Kaguya-sama wa Kokurasetai"], hint: "Romance / Comedy",
    file: "KaguyaSamaWaKokurasetai-OP1-NCBD1080.ogg", song: "Love Dramatic feat. Rikka Ihara", sourceSlug: "kaguya_sama_wa_kokurasetai_tensai_tachi_no_renai_zunousen",
  },
  {
    slug: "ao_haru_ride", title: "Blue Spring Ride",
    aliases: ["アオハライド"], hint: "Romance / Drama",
    file: "AoHaruRide-OP1.ogg", song: "Sekai wa Koi ni Ochiteiru", sourceSlug: "ao_haru_ride",
  },
  {
    slug: "sukitte_ii_na_yo", title: "Say I Love You",
    aliases: [], hint: "Romance / Drama",
    file: "Sukinayo-OP1.ogg", song: "Friendship ~ for Sukitte Ii na yo.", sourceSlug: "sukitte_ii_na_yo",
  },
  {
    slug: "lovely_complex", title: "Lovely Complex",
    aliases: ["LoveCom"], hint: "Romance / Comedy",
    file: "LovelyComplex-OP1.ogg", song: "Kimi + Boku = Love?", sourceSlug: "lovely_complex",
  },
  {
    slug: "anohana", title: "Anohana",
    aliases: ["Ano Hi Mita Hana no Namae wo Bokutachi wa Mada Shiranai.", "The Flower We Saw That Day"], hint: "Romance / Drama",
    file: "Anohana-OP1.ogg", song: "Aoi Shiori", sourceSlug: "ano_hi_mita_hana_no_namae_wo_bokutachi_wa_mada_shiranai",
  },
];

export function openingLinks(entry: Opening) {
  return {
    audioUrl: "https://a.animethemes.moe/" + entry.file,
    videoUrl: "https://v.animethemes.moe/" + entry.file.replace(/\.ogg$/, ".webm"),
  };
}
