// 默认武侠世界数据
// 包含预设的门派、NPC和初始事件，用于新游戏初始化

import type { Faction, NPC, GameEvent, WorldState } from '../types'

// ─── 门派数据 ────────────────────────────────────────────────────────────────

export const DEFAULT_FACTIONS: Faction[] = [
  {
    id: 'shaolin',
    name: '少林寺',
    philosophy: '禅武合一，以武修禅',
    region: '嵩山',
    prestige: 85,
    status: 'thriving',
    memberIds: ['shaolin_01', 'shaolin_02', 'shaolin_03', 'shaolin_04'],
    leaderNpcId: 'shaolin_01',
    foundedMonth: 1,
    dissolvedMonth: null,
  },
  {
    id: 'wudang',
    name: '武当派',
    philosophy: '以柔克刚，道法自然',
    region: '武当山',
    prestige: 80,
    status: 'thriving',
    memberIds: ['wudang_01', 'wudang_02', 'wudang_03'],
    leaderNpcId: 'wudang_01',
    foundedMonth: 1,
    dissolvedMonth: null,
  },
  {
    id: 'emei',
    name: '峨眉派',
    philosophy: '剑气合一，刚柔并济',
    region: '峨眉山',
    prestige: 70,
    status: 'normal',
    memberIds: ['emei_01', 'emei_02', 'emei_03'],
    leaderNpcId: 'emei_01',
    foundedMonth: 1,
    dissolvedMonth: null,
  },
  {
    id: 'gaibang',
    name: '丐帮',
    philosophy: '侠义为本，劫富济贫',
    region: '江南各地',
    prestige: 75,
    status: 'normal',
    memberIds: ['gaibang_01', 'gaibang_02', 'gaibang_03', 'gaibang_04'],
    leaderNpcId: 'gaibang_01',
    foundedMonth: 1,
    dissolvedMonth: null,
  },
  {
    id: 'mingjiao',
    name: '明教',
    philosophy: '焚我残火，熊熊圣火',
    region: '西域',
    prestige: 65,
    status: 'declining',
    memberIds: ['mingjiao_01', 'mingjiao_02', 'mingjiao_03'],
    leaderNpcId: 'mingjiao_01',
    foundedMonth: 1,
    dissolvedMonth: null,
  },
]

// ─── NPC 数据 ────────────────────────────────────────────────────────────────

export const DEFAULT_NPCS: NPC[] = [
  // ── 少林寺 ──
  {
    id: 'shaolin_01',
    name: '方证大师',
    factionId: 'shaolin',
    martialLevel: 9,
    traits: ['慈悲为怀', '精通佛法', '内力深厚', '处事稳重'],
    innerState: {
      goal: '弘扬佛法，维护少林威名',
      emotion: '平和',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'shaolin_02',
    name: '方生大师',
    factionId: 'shaolin',
    martialLevel: 8,
    traits: ['武学奇才', '性格刚直', '护法心切'],
    innerState: {
      goal: '守护少林，精进武学',
      emotion: '沉稳',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'shaolin_03',
    name: '空见神僧',
    factionId: 'shaolin',
    martialLevel: 10,
    traits: ['深不可测', '慈悲济世', '武功绝顶'],
    innerState: {
      goal: '化解江湖恩怨',
      emotion: '淡然',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'shaolin_04',
    name: '虚云小僧',
    factionId: 'shaolin',
    martialLevel: 3,
    traits: ['勤奋好学', '心思纯朴', '资质平庸'],
    innerState: {
      goal: '修成正果',
      emotion: '迷茫',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },

  // ── 武当派 ──
  {
    id: 'wudang_01',
    name: '张三丰',
    factionId: 'wudang',
    martialLevel: 10,
    traits: ['道法自然', '武功通神', '仙风道骨', '淡泊名利'],
    innerState: {
      goal: '悟道修身，弘扬太极',
      emotion: '超然',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'wudang_02',
    name: '宋远桥',
    factionId: 'wudang',
    martialLevel: 7,
    traits: ['稳重可靠', '善于领导', '武当七侠之首'],
    innerState: {
      goal: '辅佐师父，管理门派',
      emotion: '谨慎',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'wudang_03',
    name: '俞莲舟',
    factionId: 'wudang',
    martialLevel: 8,
    traits: ['武功高强', '性格内敛', '太极拳高手'],
    innerState: {
      goal: '精进武学，守护武当',
      emotion: '沉稳',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },

  // ── 峨眉派 ──
  {
    id: 'emei_01',
    name: '灭绝师太',
    factionId: 'emei',
    martialLevel: 8,
    traits: ['性格刚烈', '嫉恶如仇', '武功高强', '执掌倚天剑'],
    innerState: {
      goal: '重振峨眉，光大门楣',
      emotion: '急躁',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'emei_02',
    name: '周芷若',
    factionId: 'emei',
    martialLevel: 6,
    traits: ['聪慧过人', '外柔内刚', '心思缜密'],
    innerState: {
      goal: '光复峨眉',
      emotion: '复杂',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'emei_03',
    name: '丁敏君',
    factionId: 'emei',
    martialLevel: 5,
    traits: ['心胸狭窄', '嫉妒心强', '武功平平'],
    innerState: {
      goal: '争夺掌门之位',
      emotion: '嫉妒',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },

  // ── 丐帮 ──
  {
    id: 'gaibang_01',
    name: '洪七公',
    factionId: 'gaibang',
    martialLevel: 9,
    traits: ['豪爽仗义', '贪吃好酒', '降龙十八掌', '侠之大者'],
    innerState: {
      goal: '行侠仗义，品尝美食',
      emotion: '豪迈',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'gaibang_02',
    name: '黄蓉',
    factionId: 'gaibang',
    martialLevel: 7,
    traits: ['机智聪明', '古灵精怪', '打狗棒法', '精通厨艺'],
    innerState: {
      goal: '辅佐丐帮，守护爱情',
      emotion: '活泼',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'gaibang_03',
    name: '鲁有脚',
    factionId: 'gaibang',
    martialLevel: 5,
    traits: ['忠厚老实', '腿功了得', '为人稳重'],
    innerState: {
      goal: '效忠丐帮',
      emotion: '忠诚',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'gaibang_04',
    name: '梁长老',
    factionId: 'gaibang',
    martialLevel: 6,
    traits: ['经验丰富', '善于谋划', '丐帮元老'],
    innerState: {
      goal: '辅佐帮主',
      emotion: '稳重',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },

  // ── 明教 ──
  {
    id: 'mingjiao_01',
    name: '杨逍',
    factionId: 'mingjiao',
    martialLevel: 8,
    traits: ['智勇双全', '风流倜傥', '乾坤大挪移'],
    innerState: {
      goal: '光复明教',
      emotion: '傲气',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'mingjiao_02',
    name: '范遥',
    factionId: 'mingjiao',
    martialLevel: 7,
    traits: ['苦头陀', '忍辱负重', '武功高强'],
    innerState: {
      goal: '拯救明教',
      emotion: '坚忍',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'mingjiao_03',
    name: '小昭',
    factionId: 'mingjiao',
    martialLevel: 4,
    traits: ['温柔善良', '聪慧伶俐', '波斯血统'],
    innerState: {
      goal: '守护心爱之人',
      emotion: '温柔',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },

  // ── 散修 ──
  {
    id: 'wanderer_01',
    name: '独孤求败',
    factionId: null,
    martialLevel: 10,
    traits: ['剑魔', '求败一生', '武功绝顶', '隐居深山'],
    innerState: {
      goal: '寻求一败',
      emotion: '孤独',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'wanderer_02',
    name: '东方不败',
    factionId: null,
    martialLevel: 9,
    traits: ['葵花宝典', '武功盖世', '性格诡异'],
    innerState: {
      goal: '称霸武林',
      emotion: '偏执',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
  {
    id: 'wanderer_03',
    name: '风清扬',
    factionId: null,
    martialLevel: 9,
    traits: ['剑术通神', '隐世高人', '独孤九剑'],
    innerState: {
      goal: '寻找传人',
      emotion: '淡泊',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  },
]

// ─── 初始事件数据 ────────────────────────────────────────────────────────────

export const DEFAULT_EVENTS: GameEvent[] = [
  {
    id: 'event_001',
    month: 1,
    title: '少林寺方丈闭关',
    description: '少林寺方证大师宣布闭关参禅，由方生大师暂代主持事务。江湖传言，方证大师此次闭关是为了突破武学瓶颈，若成功，少林实力将更上一层楼。',
    type: 'other',
    involvedNpcIds: ['shaolin_01', 'shaolin_02'],
    involvedFactionIds: ['shaolin'],
    prestigeChanges: { shaolin: 5 },
    isPlayerIntervention: false,
  },
  {
    id: 'event_002',
    month: 1,
    title: '武当张三丰开坛讲道',
    description: '武当山张三丰真人开坛讲道，传授太极心法。各路武林人士纷纷前往聆听，武当山一时人满为患。张三丰的武功修为令在场所有人叹为观止。',
    type: 'hero_rise',
    involvedNpcIds: ['wudang_01'],
    involvedFactionIds: ['wudang'],
    prestigeChanges: { wudang: 8 },
    isPlayerIntervention: false,
  },
  {
    id: 'event_003',
    month: 1,
    title: '丐帮弟子发现秘籍残页',
    description: '丐帮弟子鲁有脚在江南一处古墓中发现了一卷残破的武功秘籍，疑似失传已久的《降龙十八掌》补遗。洪七公大喜，命人仔细研究。',
    type: 'other',
    involvedNpcIds: ['gaibang_01', 'gaibang_03'],
    involvedFactionIds: ['gaibang'],
    prestigeChanges: { gaibang: 6 },
    isPlayerIntervention: false,
  },
  {
    id: 'event_004',
    month: 1,
    title: '峨眉与丐帮弟子起冲突',
    description: '峨眉派弟子丁敏君与丐帮弟子在成都城外发生口角，双方险些动手。幸好黄蓉及时赶到调解，才避免了一场门派冲突。但双方心中都留下了芥蒂。',
    type: 'faction_conflict',
    involvedNpcIds: ['emei_03', 'gaibang_02'],
    involvedFactionIds: ['emei', 'gaibang'],
    prestigeChanges: { emei: -3, gaibang: -2 },
    isPlayerIntervention: false,
  },
  {
    id: 'event_005',
    month: 1,
    title: '明教密使现身中原',
    description: '有探子回报，明教密使范遥悄然现身中原，似乎在暗中联络各路豪杰。江湖中人议论纷纷，不知明教此番有何图谋。',
    type: 'other',
    involvedNpcIds: ['mingjiao_02'],
    involvedFactionIds: ['mingjiao'],
    prestigeChanges: { mingjiao: 3 },
    isPlayerIntervention: false,
  },
  {
    id: 'event_006',
    month: 1,
    title: '独孤求败挑战天下高手',
    description: '隐居多年的剑魔独孤求败突然现身，向天下高手发出挑战。此消息一出，江湖沸腾。各方势力都在观望，不知这位传说中的剑客实力究竟如何。',
    type: 'hero_rise',
    involvedNpcIds: ['wanderer_01'],
    involvedFactionIds: [],
    prestigeChanges: {},
    isPlayerIntervention: false,
  },
  {
    id: 'event_007',
    month: 1,
    title: '少林武当切磋武艺',
    description: '少林寺与武当派在嵩山之巅举行了一场友好的武艺切磋。双方弟子各展所长，最终不分胜负。这场切磋增进了两大门派的友谊。',
    type: 'martial_tournament',
    involvedNpcIds: ['shaolin_02', 'wudang_02'],
    involvedFactionIds: ['shaolin', 'wudang'],
    prestigeChanges: { shaolin: 3, wudang: 3 },
    isPlayerIntervention: false,
  },
  {
    id: 'event_008',
    month: 1,
    title: '江湖传闻：屠龙刀现世',
    description: '江湖中突然传出消息，失传已久的屠龙刀在东海某岛现身。各路人马闻风而动，一场腥风血雨即将展开。',
    type: 'other',
    involvedNpcIds: [],
    involvedFactionIds: [],
    prestigeChanges: {},
    isPlayerIntervention: false,
  },
]

// ─── 初始化函数 ──────────────────────────────────────────────────────────────

/**
 * 创建初始世界状态
 */
export function createInitialWorldState(): WorldState {
  // 构建 factions Record
  const factions: Record<string, Faction> = {}
  for (const faction of DEFAULT_FACTIONS) {
    factions[faction.id] = faction
  }

  // 构建 npcs Record
  const npcs: Record<string, NPC> = {}
  for (const npc of DEFAULT_NPCS) {
    // 设置初始关系（同门派关系较好）
    const npcWithRelations = { ...npc }
    for (const otherNpc of DEFAULT_NPCS) {
      if (otherNpc.id === npc.id) continue
      if (otherNpc.factionId === npc.factionId && npc.factionId !== null) {
        npcWithRelations.relationships[otherNpc.id] = 30 + Math.floor(Math.random() * 20)
      } else {
        npcWithRelations.relationships[otherNpc.id] = -10 + Math.floor(Math.random() * 20)
      }
    }
    npcs[npc.id] = npcWithRelations
  }

  return {
    currentMonth: 1,
    factions,
    npcs,
    interventionsThisMonth: 0,
    speed: 'medium',
    isPaused: false,
    version: '1.0.0',
  }
}

/**
 * 获取初始事件
 */
export function createInitialEvents(): GameEvent[] {
  return [...DEFAULT_EVENTS]
}
