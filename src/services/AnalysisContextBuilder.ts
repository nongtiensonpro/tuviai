import type {
  AnalysisBridgeContext,
  AiBirthDetails,
  AiPalaceReference,
  AiPalaceSnapshot,
  AiSihuaSummaryItem,
  AnalysisFocusContext,
  AnalysisPromptContext,
  Palace,
  PalaceName,
  Star,
  StarCategory,
  ZiweiChart,
  NguHanh,
  StarBrightness,
  TwoelveChi,
} from '../core/types/ZiweiTypes';

export function getChiNguHanh(chi: TwoelveChi): NguHanh {
  switch (chi) {
    case 'Tý':
    case 'Hợi':
      return 'Thủy';
    case 'Dần':
    case 'Mão':
      return 'Mộc';
    case 'Tỵ':
    case 'Ngọ':
      return 'Hỏa';
    case 'Thân':
    case 'Dậu':
      return 'Kim';
    case 'Sửu':
    case 'Thìn':
    case 'Mùi':
    case 'Tuất':
    default:
      return 'Thổ';
  }
}

export function getBrightnessText(brightness: StarBrightness): string {
  switch (brightness) {
    case 'M': return 'Miếu';
    case 'V': return 'Vượng';
    case 'Đ': return 'Đắc';
    case 'B': return 'Bình';
    case 'H': return 'Hãm';
    default: return '';
  }
}

const STAR_CATEGORY_LABELS: Record<StarCategory, string> = {
  main: 'chính tinh',
  cat: 'cát tinh',
  sha: 'sát tinh',
  fixed: 'sao cố định',
  support: 'phụ tinh hỗ trợ',
  other: 'tạp diệu',
};

const NHI_HOP_CHI_INDICES = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2] as const;

function formatBrightness(star: Star): string {
  const brightnessText = getBrightnessText(star.brightness);
  return brightnessText ? `; ${brightnessText} (${star.brightness})` : '';
}

function formatMainStar(star: Star): string {
  const sihua = star.sihua ? `; Hóa ${star.sihua}` : '';
  return `${star.name} [hành ${star.nguHanh}${formatBrightness(star)}${sihua}]`;
}

function formatAuxStar(star: Star): string {
  const sihua = star.sihua ? `; Hóa ${star.sihua}` : '';
  return `${star.name} [${STAR_CATEGORY_LABELS[star.category]}; hành ${star.nguHanh}${formatBrightness(star)}${sihua}]`;
}

function formatSihuaSummary(palace: Palace): string[] {
  return palace.sihua.map(trigger =>
    `${trigger.starName} Hóa ${trigger.type}${trigger.fromYear ? ' (bản mệnh theo năm sinh)' : ''}`,
  );
}

function buildPalaceReference(palace: Palace): AiPalaceReference {
  return {
    palaceName: palace.palaceName,
    diaChi: palace.chi,
  };
}

function buildPalaceSnapshot(palace: Palace, palaces: Palace[]): AiPalaceSnapshot {
  const palaceAt = (chiIndex: number): Palace => palaces[(chiIndex + 12) % 12]!;
  const oppositePalace = palaceAt(palace.chiIndex + 6);
  const borrowedFrom = palace.borrowedStars.length > 0
    ? buildPalaceReference(oppositePalace)
    : undefined;

  return {
    palaceName: palace.palaceName,
    chiIndex: palace.chiIndex,
    diaChi: palace.chi,
    thienCan: palace.can,
    canChi: `${palace.can} ${palace.chi}`,
    nguHanh: getChiNguHanh(palace.chi),
    mainStars: palace.mainStars.map(formatMainStar),
    // Không lọc Tuần/Triệt hoặc sao nhỏ: prompt phải nhận đúng toàn bộ
    // danh sách phụ tinh mà engine đã an, kèm loại sao, hành và độ sáng.
    auxStars: palace.auxStars.map(formatAuxStar),
    borrowedMainStars: palace.borrowedStars.map(star =>
      `${formatMainStar(star)} (mượn từ ${oppositePalace.palaceName} tại ${oppositePalace.chi})`,
    ),
    borrowedFrom,
    sihua: formatSihuaSummary(palace),
    trangSinh: palace.trangSinh,
    daiHan: palace.daiHan,
    tieuHan: palace.tieuHan,
    isThanPalace: palace.isThanPalace,
    hasTuanKhong: palace.hasTuanKhong,
    hasTrietKhong: palace.hasTrietKhong,
    relations: {
      xungChieu: buildPalaceReference(oppositePalace),
      tamHop: [
        buildPalaceReference(palaceAt(palace.chiIndex + 4)),
        buildPalaceReference(palaceAt(palace.chiIndex + 8)),
      ],
      nhiHop: buildPalaceReference(palaceAt(NHI_HOP_CHI_INDICES[palace.chiIndex] ?? palace.chiIndex)),
      giapCung: [
        buildPalaceReference(palaceAt(palace.chiIndex - 1)),
        buildPalaceReference(palaceAt(palace.chiIndex + 1)),
      ],
    },
  };
}

function describeStarGroup(label: string, stars: string[]): string {
  if (stars.length === 0) {
    return `${label}: không nổi bật`;
  }

  return `${label}: ${stars.join(', ')}`;
}

function describePalace(snapshot: AiPalaceSnapshot): string {
  const markers: string[] = [];

  if (snapshot.isThanPalace) {
    markers.push('an Thân');
  }

  if (snapshot.hasTuanKhong) {
    markers.push('có Tuần Không');
  }

  if (snapshot.hasTrietKhong) {
    markers.push('có Triệt Không');
  }

  if (snapshot.borrowedMainStars.length > 0 && snapshot.mainStars.length === 0) {
    markers.push(`vô chính diệu, mượn ${snapshot.borrowedMainStars.join(', ')}`);
  }

  const markerText = markers.length > 0 ? `; ${markers.join('; ')}` : '';

  return `${snapshot.palaceName} (${snapshot.diaChi}) - ${describeStarGroup('chính tinh', snapshot.mainStars)}; ${describeStarGroup('phụ tinh', snapshot.auxStars)}${markerText}`;
}

function getTamHopPalaces(target: Palace, palaces: Palace[]): Palace[] {
  const first = palaces[(target.chiIndex + 4) % 12];
  const second = palaces[(target.chiIndex + 8) % 12];

  return [first, second].filter((palace): palace is Palace => !!palace);
}

function uniquePalaceNames(names: PalaceName[]): PalaceName[] {
  return Array.from(new Set(names));
}

function buildFocusContext(
  chart: ZiweiChart,
  targetPalaceName?: PalaceName,
): AnalysisFocusContext {
  if (!targetPalaceName) {
    return {
      tamHopPalaces: [],
      focusHighlights: [
        'Trọng tâm hiện tại là tổng quan mệnh bàn, ưu tiên các trục Mệnh, Thân, Tài Bạch, Quan Lộc.',
      ],
      referencedPalaces: [],
    };
  }

  const targetPalace = chart.palaces.find(palace => palace.palaceName === targetPalaceName);
  if (!targetPalace) {
    return {
      targetPalaceName,
      tamHopPalaces: [],
      focusHighlights: [
        `Không tìm thấy snapshot của cung ${targetPalaceName}; cần bám vào các dữ kiện mệnh bàn còn lại.`,
      ],
      referencedPalaces: [targetPalaceName],
    };
  }

  const tamHopPalaces = getTamHopPalaces(targetPalace, chart.palaces);
  const oppositePalace = chart.palaces[(targetPalace.chiIndex + 6) % 12];

  const targetSnapshot = buildPalaceSnapshot(targetPalace, chart.palaces);
  const tamHopSnapshots = tamHopPalaces.map(palace => buildPalaceSnapshot(palace, chart.palaces));
  const oppositeSnapshot = oppositePalace
    ? buildPalaceSnapshot(oppositePalace, chart.palaces)
    : undefined;

  const focusHighlights = [
    `Cung ${targetSnapshot.palaceName} tọa ${targetSnapshot.diaChi}; ${describeStarGroup('chính tinh', targetSnapshot.mainStars)}; ${describeStarGroup('phụ tinh', targetSnapshot.auxStars)}.`,
    `Tam phương của ${targetSnapshot.palaceName} gồm ${tamHopSnapshots.map(snapshot => `${snapshot.palaceName} (${snapshot.diaChi})`).join(', ')}.`,
  ];

  if (oppositeSnapshot) {
    focusHighlights.push(
      `Cung xung chiếu là ${oppositeSnapshot.palaceName} (${oppositeSnapshot.diaChi}); ${describeStarGroup('chính tinh', oppositeSnapshot.mainStars)}.`,
    );
  }

  if (targetSnapshot.borrowedMainStars.length > 0 && targetSnapshot.mainStars.length === 0 && oppositeSnapshot) {
    focusHighlights.push(
      `Cung ${targetSnapshot.palaceName} vô chính diệu, cần mượn ${targetSnapshot.borrowedMainStars.join(', ')} từ ${oppositeSnapshot.palaceName}.`,
    );
  }

  const nearbySihua = [targetSnapshot, ...tamHopSnapshots, oppositeSnapshot]
    .filter((snapshot): snapshot is AiPalaceSnapshot => !!snapshot)
    .flatMap(snapshot => snapshot.sihua.map(item => `${snapshot.palaceName}: ${item}`));

  if (nearbySihua.length > 0) {
    focusHighlights.push(`Tứ Hóa quanh vùng trọng tâm: ${nearbySihua.join('; ')}.`);
  }

  return {
    targetPalaceName,
    targetPalace: targetSnapshot,
    tamHopPalaces: tamHopSnapshots,
    oppositePalace: oppositeSnapshot,
    focusHighlights,
    referencedPalaces: uniquePalaceNames([
      targetSnapshot.palaceName,
      ...tamHopSnapshots.map(snapshot => snapshot.palaceName),
      ...(oppositeSnapshot ? [oppositeSnapshot.palaceName] : []),
    ]),
  };
}

function buildChartHighlights(chart: ZiweiChart): string[] {
  const thanPalace = chart.palaces.find(palace => palace.isThanPalace);
  const menhPalace = chart.palaces.find(palace => palace.palaceName === 'Mệnh');
  const quanLocPalace = chart.palaces.find(palace => palace.palaceName === 'Quan Lộc');
  const taiBachPalace = chart.palaces.find(palace => palace.palaceName === 'Tài Bạch');

  const highlights = [
    `Mệnh đóng tại ${chart.cungMenhChi}; ${thanPalace ? `Thân cư ${thanPalace.palaceName} (${thanPalace.chi})` : `Thân tại ${chart.cungThanChi}`}; ${chart.tenCuc}; ${chart.amDuongLy}.`,
    `Bản mệnh ${chart.banMenh}; ${chart.amDuongNamNu}; ${chart.menhCucSinhKhac}.`,
  ];

  if (menhPalace) {
    highlights.push(`Cung Mệnh: ${describePalace(buildPalaceSnapshot(menhPalace, chart.palaces))}.`);
  }

  if (quanLocPalace && taiBachPalace) {
    highlights.push(
      `Trục sự nghiệp - tài lộc: ${describePalace(buildPalaceSnapshot(quanLocPalace, chart.palaces))}. ${describePalace(buildPalaceSnapshot(taiBachPalace, chart.palaces))}.`,
    );
  }

  const sihuaHighlights = chart.palaces
    .map(palace => {
      const items = formatSihuaSummary(palace);
      return items.length > 0 ? `${palace.palaceName}: ${items.join(', ')}` : '';
    })
    .filter(Boolean);

  if (sihuaHighlights.length > 0) {
    highlights.push(`Các cung có Tứ Hóa nổi bật: ${sihuaHighlights.join('; ')}.`);
  }

  const voidPalaces = chart.palaces
    .filter(palace => palace.mainStars.length === 0)
    .map(palace => {
      const borrowed = palace.borrowedStars.length > 0
        ? `mượn ${palace.borrowedStars.map(formatMainStar).join(', ')}`
        : 'chưa có sao mượn';
      return `${palace.palaceName} (${borrowed})`;
    });

  if (voidPalaces.length > 0) {
    highlights.push(`Các cung vô chính diệu cần lưu ý: ${voidPalaces.join('; ')}.`);
  }

  return highlights;
}

function buildKeyPalaces(chart: ZiweiChart): AiPalaceSnapshot[] {
  const thanPalace = chart.palaces.find(palace => palace.isThanPalace);
  const importantNames: PalaceName[] = ['Mệnh', 'Quan Lộc', 'Tài Bạch'];

  if (thanPalace) {
    importantNames.push(thanPalace.palaceName);
  }

  return uniquePalaceNames(importantNames)
    .map(name => chart.palaces.find(palace => palace.palaceName === name))
    .filter((palace): palace is Palace => !!palace)
    .map(palace => buildPalaceSnapshot(palace, chart.palaces));
}

function buildFocusPalaces(
  chart: ZiweiChart,
  focusContext: AnalysisFocusContext,
): AiPalaceSnapshot[] | undefined {
  if (!focusContext.targetPalaceName) {
    return undefined;
  }

  return uniquePalaceNames(focusContext.referencedPalaces)
    .map(name => chart.palaces.find(palace => palace.palaceName === name))
    .filter((palace): palace is Palace => !!palace)
    .map(palace => buildPalaceSnapshot(palace, chart.palaces));
}

function buildAll12Palaces(chart: ZiweiChart): AiPalaceSnapshot[] {
  return chart.palaces.map(palace => buildPalaceSnapshot(palace, chart.palaces));
}

function padTimePart(value: number): string {
  return String(value).padStart(2, '0');
}

function buildBirthDetails(chart: ZiweiChart): AiBirthDetails {
  const solar = chart.solarDate;
  const lunar = chart.lunarDate;
  const solarMinute = solar.minute ?? 0;
  const trueSolarTime = typeof solar.trueSolarHour === 'number'
    ? `${padTimePart(solar.trueSolarHour)}:${padTimePart(solar.trueSolarMinute ?? 0)}`
    : undefined;

  return {
    solarDate: `${padTimePart(solar.day)}/${padTimePart(solar.month)}/${solar.year}`,
    solarTime: `${padTimePart(solar.hour)}:${padTimePart(solarMinute)}`,
    solarHour: solar.hour,
    solarMinute,
    lunarDate: `${padTimePart(lunar.day)}/${padTimePart(lunar.month)}/${lunar.year}${lunar.isLeap ? ' (tháng nhuận)' : ''}`,
    lunarHourChi: lunar.hourChi,
    lunarMonthForStarring: lunar.monthForStarring,
    isLeapMonth: lunar.isLeap,
    isEarlyZiAdjusted: lunar.isEarlyZiAdjusted ?? false,
    earlyZiMode: solar.earlyZiMode ?? 'next_day',
    leapMonthMode: solar.leapMonthMode ?? 'first_half',
    birthPlace: solar.birthPlace,
    longitude: solar.longitude,
    timezoneUsed: solar.timezoneUsed,
    trueSolarTimeApplied: solar.isTrueSolarTimeApplied ?? false,
    trueSolarTime,
    eotMinutes: solar.eot,
    longitudeOffsetMinutes: solar.longitudeOffset,
    totalOffsetMinutes: solar.totalOffset,
    historicalTimezoneApplied: solar.isHistoricalTimezoneApplied ?? false,
  };
}

function buildSihuaSummary(chart: ZiweiChart): AiSihuaSummaryItem[] {
  return chart.palaces.flatMap(palace =>
    palace.sihua.map(trigger => ({
      starName: trigger.starName,
      type: trigger.type,
      palaceName: palace.palaceName,
      diaChi: palace.chi,
      fromYear: trigger.fromYear,
    })),
  );
}

function buildDataScope() {
  return {
    chartType: 'natal' as const,
    description: 'Mệnh bàn năm sinh theo Nam Tông (Tam Hợp). chartFacts.all12Palaces là nguồn dữ kiện chuẩn; derivedSignals chỉ là các điểm nhấn giúp xác định thứ tự ưu tiên khi đọc.',
    limitations: [
      'Không có bảng sao lưu niên, lưu nguyệt, lưu nhật hoặc tự hóa theo hạn; không tự bổ sung các lớp sao này.',
      'daiHan là tuổi bắt đầu đại hạn tại cung. Không suy ra năm Dương lịch hoặc diễn biến một năm cụ thể nếu không có dữ kiện năm xem hạn.',
      'tieuHan chỉ được sử dụng khi trường này xuất hiện trong snapshot của cung; nếu vắng mặt thì coi như chưa được cung cấp.',
      'borrowedMainStars là chính tinh mượn từ cung xung chiếu của cung vô chính diệu, không phải chính tinh tọa thủ thực tế tại bản cung.',
    ],
  };
}

export class AnalysisContextBuilder {
  static buildInitialAnalysisContext(
    chart: ZiweiChart,
    targetPalaceName?: PalaceName,
    userQuestion?: string,
    bridgeContext?: AnalysisBridgeContext,
  ): AnalysisPromptContext {
    const thanPalace = chart.palaces.find(palace => palace.isThanPalace);
    const menhPalace = chart.palaces[chart.cungMenhIndex];
    const focusContext = buildFocusContext(chart, targetPalaceName);
    const focusPalaces = buildFocusPalaces(chart, focusContext);

    return {
      userIntent: {
        mode: 'initial_analysis',
        focusArea: targetPalaceName ?? 'overall',
        userQuestion,
      },
      chartFacts: {
        basicInfo: {
          ngaySinhDuongLich: `${chart.solarDate.day}/${chart.solarDate.month}/${chart.solarDate.year}`,
          ngaySinhAmLich: `${chart.lunarDate.day}/${chart.lunarDate.month}/${chart.lunarDate.year}${chart.lunarDate.isLeap ? ' (tháng nhuận)' : ''}`,
          gioDia: chart.lunarDate.hourChi,
          namCanChi: chart.namCanChi.displayName,
          gioiTinh: chart.gender === 'male' ? 'Nam' : 'Nữ',
          banMenh: chart.banMenh,
          nguHanhCuc: chart.tenCuc,
          nguHanhCucSo: chart.nguHanhCuc,
          amDuongLy: chart.amDuongLy,
          amDuongNamNu: chart.amDuongNamNu,
          menhCucSinhKhac: chart.menhCucSinhKhac,
          menhChu: chart.menhChu,
          thanChu: chart.thanChu,
          cungMenh: chart.cungMenhChi,
          cungMenhCanChi: menhPalace ? `${menhPalace.can} ${menhPalace.chi}` : chart.cungMenhChi,
          cungThan: chart.cungThanChi,
          cungThanCanChi: thanPalace ? `${thanPalace.can} ${thanPalace.chi}` : chart.cungThanChi,
          thanCuTaiCung: thanPalace?.palaceName ?? 'Mệnh',
        },
        birthDetails: buildBirthDetails(chart),
        dataScope: buildDataScope(),
        sihuaSummary: buildSihuaSummary(chart),
        keyPalaces: buildKeyPalaces(chart),
        all12Palaces: buildAll12Palaces(chart),
        ...(focusPalaces ? { focusPalaces } : {}),
      },
      derivedSignals: {
        chartHighlights: buildChartHighlights(chart),
        focusContext,
      },
      bridgeContext,
    };
  }

  /** Bản tham chiếu chỉ gồm dữ kiện lá số, dùng kèm bộ nhớ trong follow-up chat */
  static stringifyChartReference(chart: ZiweiChart): string {
    const context = this.buildInitialAnalysisContext(chart);
    const {
      keyPalaces: _keyPalaces,
      focusPalaces: _focusPalaces,
      ...chartFacts
    } = context.chartFacts;

    return JSON.stringify({ chartFacts }, null, 2);
  }

  static stringifyContext(
    context: AnalysisPromptContext,
    options?: { compactForPrompt?: boolean },
  ): string {
    if (!options?.compactForPrompt) {
      return JSON.stringify(context, null, 2);
    }

    // Các snapshot trọng tâm vẫn hữu ích cho thread memory nội bộ nhưng đã có
    // trong all12Palaces. Bỏ chúng khỏi payload gửi AI để mỗi cung chỉ xuất
    // hiện một lần; giữ lại highlight và danh sách cung liên quan để neo focus.
    const {
      keyPalaces: _keyPalaces,
      focusPalaces: _focusPalaces,
      ...chartFacts
    } = context.chartFacts;
    const {
      targetPalace: _targetPalace,
      tamHopPalaces: _tamHopPalaces,
      oppositePalace: _oppositePalace,
      ...focusContext
    } = context.derivedSignals.focusContext;

    return JSON.stringify({
      ...context,
      chartFacts,
      derivedSignals: {
        ...context.derivedSignals,
        focusContext,
      },
    }, null, 2);
  }
}
