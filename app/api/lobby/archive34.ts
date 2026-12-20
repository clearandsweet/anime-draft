import type { Character, HistoryEntry, LobbyState } from "./logic";
import type { VoteTotals } from "./votesLogic";

// Recovered from the Dec 14, 2025 recording. The join list (12:09) gives the
// IDs/colors, the last-pick banner gives the order, and the final screens
// (1:50:55–1:54:35) give the boards and totals. Portraits use AniList IDs.
// Individual 2025 favourite counts were not recorded for every pick.
const slots = [
  "Waifu", "Husbando", "Not Human", "Not Alive or Artificial", "Old",
  "Minor Character", "Evil", "Child", "Comic Relief", "Wildcard",
];

type RecordedBoard = {
  id: string;
  name: string;
  color: string;
  popularityTotal: number;
  picks: [round: number, id: number, name: string, native: string, gender: string, portrait: string][];
};

const boards: RecordedBoard[] = [
  {
    id: "p2", name: "Sock Puppet Dannie", color: "sky", popularityTotal: 7865,
    picks: [
      [4, 63, "Winry Rockbell", "ウィンリィ・ロックベル", "Female", "63-xloedtYxiJ2E.jpg"],
      [1, 1906, "Touta Matsuda", "松田桃太", "Male", "n1906-JCWKEGGook3Z.png"],
      [8, 6152, "Muta", "ムタ", "Male", "b6152-QkvRHtVoPSJt.png"],
      [10, 127318, "Emilico", "エミリコ", "Female", "b127318-JTyhIyNHR2Be.png"],
      [9, 129136, "Alan Stuart", "アラン・ステイア一 ト", "Male", "b129136-TD43peyVWvON.jpg"],
      [3, 172136, "Black Maria", "ブラックマリア", "Female", "b172136-OP1dmL2ZwTah.jpg"],
      [7, 197152, "Hikaru Kamisaki", "狼嵜光", "Female", "b197152-ImnAImDT5Ujs.png"],
      [2, 126225, "Emiru Aisaki", "愛崎えみる", "Female", "b126225-iTmk4JcpLZNI.jpg"],
      [5, 130665, "Hana Uzaki", "宇崎花", "Female", "b130665-eb65zDu3doTn.jpg"],
      [6, 319595, "Mayu Kuroe", "黒江真由", "Female", "b319595-tw0XSds9k0d9.jpg"],
    ],
  },
  {
    id: "p1", name: "King", color: "rose", popularityTotal: 30749,
    picks: [
      [2, 65239, "Esdeath", "エスデス", "Female", "b65239-2S3t2vSyUew9.png"],
      [1, 3358, "Makoto Itou", "伊藤誠", "Male", "b3358-tQvnbNiByQHH.jpg"],
      [6, 122444, "Reg", "レグ", "Male", "b122444-9rGUpcjwygHD.png"],
      [8, 227, "Chii", "ちぃ", "Female", "b227-UBfxedtnTzH2.jpg"],
      [4, 234824, "Seiko Ayase", "綾瀬星子", "Female", "b234824-i3s64ueaBqGq.png"],
      [3, 86683, "Hawk", "ホーク", "Male", "n86683-ZXPoLZnKqNtx.png"],
      [5, 604, "Void", "ボイド", "Unknown", "b604-vQdHCxkTarh5.png"],
      [7, 103, "Duo Maxwell", "デュオ・マックスウェル", "Male", "b103-noYxGpqgx4e0.png"],
      [9, 121102, "Yuu Ishigami", "石上優", "Male", "b121102-tiQFxnSEIAwm.png"],
      [10, 124696, "Hayase Nagatoro", "長瀞早瀬", "Female", "b124696-du2Kszxelh1S.png"],
    ],
  },
  {
    id: "p7", name: "Gizmo", color: "lime", popularityTotal: 52580,
    picks: [
      [1, 128106, "Chizuru Ichinose", "一ノ瀬ちづる", "Female", "b128106-zSTsuULvz6PX.png"],
      [3, 35252, "Rintarou Okabe", "岡部倫太郎", "Male", "b35252-DY9TW6pusqeh.png"],
      [4, 13773, "Migi", "ミギー", "Male", "b13773-Kuak0WTeTU9z.png"],
      [5, 3797, "Paprika", "パプリカ", "Female", "n3797-PKb6L9RXcgdS.png"],
      [7, 204522, "Hiroshi Odokawa", "小戸川宏", "Male", "b204522-tiKCzn4Wxpys.png"],
      [6, 219734, "Serie", "ゼーリエ", "Female", "b219734-aS4UMAb16DGd.jpg"],
      [9, 121701, "Isabella", "イザベラ", "Female", "b121701-hP5hanKRUH9u.png"],
      [2, 138100, "Anya Forger", "アーニャ・フォージャー", "Female", "b138100-4Li0tWRCa5bQ.png"],
      [8, 67327, "Yuu Nishinoya", "西谷夕", "Male", "b67327-zQb1dlC7joPb.jpg"],
      [10, 13533, "Ayane Yano", "矢野あやね", "Female", "b13533-h57wBVMsdCjo.jpg"],
    ],
  },
  {
    id: "p3", name: "Kai", color: "emerald", popularityTotal: 31987,
    picks: [
      [10, 251, "Haruhi Suzumiya", "涼宮ハルヒ", "Female", "b251-8DTaCNkSvBQ8.png"],
      [2, 162, "Vash the Stampede", "ヴァッシュ・ザ・スタンピード", "Male", "b162-kfdfqsX7Xjf0.png"],
      [4, 32800, "Panty Anarchy", "アナーキー・パンティ", "Female", "b32800-1nEWR0rPlXjo.png"],
      [5, 123385, "Phosphophyllite", "フォスフォフィライト", "Non-binary", "b123385-ild8gXk13xcO.png"],
      [1, 7373, "Holo", "ホロ", "Female", "b7373-1BH0gELuZmHD.jpg"],
      [7, 127650, "Tae Yamada", "山田たえ", "Female", "n127650-sJrUSwE4taUC.png"],
      [3, 1261, "Kaworu Nagisa", "渚カヲル", "Male", "b1261-HYRv3HpsSL92.jpg"],
      [8, 15888, "Hana Morenos", "ハッチン", "Unknown", "15888.jpg"],
      [6, 76266, "Inferno Cop", "インフェルノコップ", "Unknown", "76266.jpg"],
      [9, 1700, "Oscar François de Jarjayes", "オスカル・フランソワ・ド・ジャルジェ", "Female", "b1700-VL3pDPCzeMzN.png"],
    ],
  },
  {
    id: "p6", name: "Som", color: "indigo", popularityTotal: 21082,
    picks: [
      [10, 120970, "Tohru", "トール", "Female", "b120970-knjWLdlQIs1y.jpg"],
      [3, 154592, "Wuxian", "无限", "Male", "b154592-ZU7VLTFxkV7W.png"],
      [9, 265486, "Yukichi", "諭吉", "Male", "b265486-F1NUcHA3F1xk.jpg"],
      [6, 168774, "Nazuna Nanakusa", "七草ナズナ", "Female", "b168774-zoB9InjmXYq2.png"],
      [7, 89029, "Rory Mercury", "ロゥリィ・マーキュリー", "Female", "89029-dkTeY6564JNP.png"],
      [2, 241582, "Sansa Tamakawa", "玉川三茶", "Unknown", "b241582-CMduR6cxiMX5.jpg"],
      [4, 129132, "Muzan Kibutsuji", "鬼舞辻無惨", "Male", "b129132-4nIZakUZ1o8W.jpg"],
      [1, 199892, "Ai Ooto", "大戸アイ", "Female", "b199892-IUa7rBAT4j9H.png"],
      [5, 258506, "Jin Enjouji", "円城寺 仁", "Male", "b258506-mMMInKyQq7ib.png"],
      [8, 279507, "Suletta Mercury", "スレッタ・マーキュリー", "Female", "b279507-nKzMuTa8fBek.png"],
    ],
  },
  {
    id: "p8", name: "Ed", color: "cyan", popularityTotal: 71815,
    picks: [
      [3, 133676, "Marin Kitagawa", "喜多川海夢", "Female", "b133676-kV2czE3C8Qls.png"],
      [10, 127691, "Satoru Gojou", "五条悟", "Male", "b127691-9zqh1xpIubn7.png"],
      [1, 4159, "Nina Tucker", "ニーナ・タッカー", "Female", "b4159-g0Q6tQ9SCq6R.jpg"],
      [5, 1795, "Motoko Kusanagi", "草薙素子", "Female", "b1795-vKakY5aXVyCl.jpg"],
      [7, 6167, "Muten Roushi", "武天老師", "Male", "b6167-aMPt1bHf5YbV.jpg"],
      [2, 81935, "Satoru", "サトル", "Male", "b81935-NGDgB9J4MMlF.png"],
      [4, 133699, "Suguru Getou", "夏油傑", "Male", "b133699-FCnXaISgazAi.png"],
      [8, 2473, "Satoshi", "サトシ", "Male", "b2473-JDoo3I82Km4l.png"],
      [6, 89364, "Kazuma Satou", "佐藤和真", "Male", "b89364-7Th8Tv1XKJtt.png"],
      [9, 1892, "Pen Pen", "ペンペン", "Male", "b1892-sjqNrZpbddu8.png"],
    ],
  },
  {
    id: "p4", name: "Mike", color: "amber", popularityTotal: 31929,
    picks: [
      [10, 132847, "Yue", "ユエ", "Female", "b132847-rxYUEsbcLxTm.png"],
      [6, 123145, "Marulk", "マルルク", "Male", "123145-wWYcJ3SOF426.png"],
      [2, 122445, "Nanachi", "ナナチ", "Unknown", "b122445-5uDu8wMy8Jxi.png"],
      [5, 23602, "Shinobu Oshino", "忍野忍", "Female", "b23602-Z4MDNYcoAWZu.png"],
      [1, 1534, "Rika Furude", "古手梨花", "Female", "b1534-CtOvaSPOMZne.png"],
      [7, 260974, "Kao Akebi", "明日花緒", "Female", "b260974-YX08Hdxrw3WE.png"],
      [4, 121052, "Tanya Degurechaff", "ターニャ・デグレチャフ", "Female", "b121052-bQZT3nIvaryX.png"],
      [3, 54151, "Renge Miyauchi", "宮内れんげ", "Female", "b54151-V8Qh2l2gTxvH.jpg"],
      [9, 7716, "Komoe Harumachi", "春町小萌", "Female", "b7716-OilUcim7Cdra.png"],
      [8, 127652, "Lily Hoshikawa", "星川リリィ", "Female", "b127652-DVP9Nobu7j8K.png"],
    ],
  },
  {
    id: "p5", name: "Nick", color: "fuchsia", popularityTotal: 56414,
    picks: [
      [9, 89362, "Aqua", "アクア", "Female", "b89362-ibkc0eoECaW1.png"],
      [8, 507, "Howl", "ハウル", "Male", "b507-g9yz1GTLtPla.jpg"],
      [2, 125877, "Mitty", "ミーティ", "Unknown", "b125877-nFoMWC2T67Tx.jpg"],
      [5, 644, "Pino", "ピノ", "Female", "b644-MWIpgfiIyzem.png"],
      [4, 176754, "Frieren", "フリーレン", "Female", "b176754-PCnpqIOkjhFk.png"],
      [1, 6106, "Mr. Popo", "ミスター・ポポ", "Unknown", "6106.jpg"],
      [3, 1336, "Char Aznable", "シャア・アズナブル", "Male", "b1336-VjllcTHMDuhI.png"],
      [6, 209532, "Bojji", "ボッジ", "Male", "b209532-s7ciwKqKrIw7.png"],
      [7, 6356, "Joseph Joestar", "ジョセフ・ジョースター", "Male", "b6356-RImEfUfHpC58.png"],
      [10, 266372, "Takopi", "タコピー", "Unknown", "b266372-zUgh0xxukbW8.png"],
    ],
  },
];

export const archiveMeta = {
  id: "34",
  archiveTitle: "Plumma Summa Anime Draft 2025",
  // Use the observed start of play for discovery. Only the finish time is exact.
  createdAt: "2025-12-14T22:08:37.000Z",
  updatedAt: "2025-12-14T23:47:07.000Z",
  lastPickAt: "2025-12-14T23:46:34.000Z",
  hostName: "Kai",
  playersCount: boards.length,
  draftType: "anime",
  status: "completed",
  preset: "classic",
} as const;

// At 1:58:02 two ballots were visible. Keep this historical snapshot
// separate from reopened voting. No voter records or later totals survived.
export const recordedStandings: VoteTotals = {
  p8: { first: 0, second: 2, third: 0, points: 4 },
  p3: { first: 1, second: 0, third: 0, points: 3 },
  p6: { first: 1, second: 0, third: 0, points: 3 },
  p1: { first: 0, second: 0, third: 1, points: 1 },
  p2: { first: 0, second: 0, third: 1, points: 1 },
  p5: { first: 0, second: 0, third: 0, points: 0 },
  p7: { first: 0, second: 0, third: 0, points: 0 },
  p4: { first: 0, second: 0, third: 0, points: 0 },
};

export function restoredDraft(): LobbyState {
  const history: HistoryEntry[] = [];
  const players = boards.map(({ picks, ...player }, playerIndex) => {
    const board: Record<string, Character> = {};
    picks.forEach(([round, id, full, native, gender, file], i) => {
      const slot = slots[i];
      const char = {
        id, name: { full, native }, gender,
        image: { large: "https://s4.anilist.co/file/anilistcdn/character/large/" + file },
      };
      board[slot] = char;
      const seat = round % 2 ? playerIndex : boards.length - playerIndex - 1;
      history[(round - 1) * boards.length + seat] = {
        playerIndex, char, slot, previousRound: round, previousCurrentPlayerIndex: playerIndex,
      };
    });
    return { ...player, slots: board };
  });
  const last = history[history.length - 1];
  return {
    archiveTitle: archiveMeta.archiveTitle,
    draftType: "anime", preset: "classic", categoryMode: "default",
    hostName: archiveMeta.hostName, players, history, slotNames: [...slots],
    startedAt: archiveMeta.createdAt, completedAt: archiveMeta.updatedAt,
    draftedIds: history.map((entry) => entry.char.id),
    lastPick: { playerName: players[last.playerIndex].name, char: last.char, slot: last.slot },
    draftActive: false, isPaused: false, orderShuffled: true,
    round: 10, currentPlayerIndex: 0, timerDuration: 300, timerSeconds: 0,
    lastTickAt: Date.parse(archiveMeta.updatedAt), targetPlayers: players.length,
    readyPlayerIds: [], competitions: [], version: 1,
  };
}
