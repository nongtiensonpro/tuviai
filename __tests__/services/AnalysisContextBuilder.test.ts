import { AnalysisContextBuilder } from '@services/AnalysisContextBuilder';
import { createMockChart } from '../fixtures/mockChart';

describe('AnalysisContextBuilder', () => {
  it('builds a focused context with tam hop and xung chieu palaces', () => {
    const context = AnalysisContextBuilder.buildInitialAnalysisContext(
      createMockChart(),
      'Mệnh',
      'Sự nghiệp nên ưu tiên điều gì?',
    );

    expect(context.userIntent).toEqual({
      mode: 'initial_analysis',
      focusArea: 'Mệnh',
      userQuestion: 'Sự nghiệp nên ưu tiên điều gì?',
    });

    expect(context.chartFacts.keyPalaces.map(palace => palace.palaceName)).toEqual(
      expect.arrayContaining(['Mệnh', 'Quan Lộc', 'Tài Bạch']),
    );

    expect(context.chartFacts.basicInfo.thanCuTaiCung).toBe('Quan Lộc');
    expect(context.chartFacts.basicInfo.nguHanhCucSo).toBe(4);
    expect(context.chartFacts.basicInfo.cungMenhCanChi).toBe('Giáp Dần');
    expect(context.chartFacts.basicInfo.cungThanCanChi).toBe('Giáp Tuất');

    expect(context.derivedSignals.focusContext.referencedPalaces).toEqual(
      expect.arrayContaining(['Mệnh', 'Tài Bạch', 'Quan Lộc', 'Thiên Di']),
    );

    expect(context.derivedSignals.focusContext.focusHighlights.join(' ')).toContain('Tam phương');
    expect(context.derivedSignals.focusContext.focusHighlights.join(' ')).toContain('Tứ Hóa');
  });

  it('includes chart-wide highlights for overall analysis', () => {
    const context = AnalysisContextBuilder.buildInitialAnalysisContext(createMockChart());
    const combinedHighlights = context.derivedSignals.chartHighlights.join(' ');

    expect(context.userIntent.focusArea).toBe('overall');
    expect(combinedHighlights).toContain('Mệnh đóng tại Dần');
    expect(combinedHighlights).toContain('Các cung vô chính diệu');
    expect(combinedHighlights).toContain('Các cung có Tứ Hóa nổi bật');
  });

  it('keeps bridge context when analysis continues from another focus', () => {
    const context = AnalysisContextBuilder.buildInitialAnalysisContext(
      createMockChart(),
      'Quan Lộc',
      undefined,
      {
        sourceFocusArea: 'Mệnh',
        targetFocusArea: 'Quan Lộc',
        summary: 'Mạch trước đang xoay quanh năng lực tự chủ của cung Mệnh.',
        referencedPalaces: ['Mệnh', 'Quan Lộc'],
        recentUserQuestions: ['Nếu đổi việc thì nên nghiêng về môi trường nào?'],
        transitionReason: 'Người dùng vừa chuyển từ cung Mệnh sang cung Quan Lộc để đào sâu sự nghiệp.',
      },
    );

    expect(context.bridgeContext?.sourceFocusArea).toBe('Mệnh');
    expect(context.bridgeContext?.targetFocusArea).toBe('Quan Lộc');
    expect(context.bridgeContext?.transitionReason).toContain('chuyển từ cung Mệnh');
  });

  it('enriches Palace snapshots with nguHanh and detailed star element/brightness names', () => {
    const context = AnalysisContextBuilder.buildInitialAnalysisContext(createMockChart(), 'Mệnh');
    const menhPalace = context.chartFacts.keyPalaces.find(p => p.palaceName === 'Mệnh');
    
    expect(menhPalace).toBeDefined();
    expect(menhPalace?.nguHanh).toBe('Mộc'); // Cung Dần hành Mộc
    
    // Check main star formatting: e.g. "Vũ Khúc (Kim - Đắc)" or similar depending on mockChart
    // Let's check mockChart mainStars: createMainStar('Thiên Đồng', 0, 'B', 'Thủy')
    const phucDucPalace = context.chartFacts.all12Palaces.find(p => p.palaceName === 'Phúc Đức');
    expect(phucDucPalace?.mainStars[0]).toContain('Thiên Đồng');
    expect(phucDucPalace?.mainStars[0]).toContain('Thủy'); // Element Thủy
    expect(phucDucPalace?.mainStars[0]).toContain('Bình'); // 'B' maps to 'Bình'
  });

  it('provides all 12 palaces in the context ordered by chiIndex', () => {
    const context = AnalysisContextBuilder.buildInitialAnalysisContext(createMockChart());
    
    expect(context.chartFacts.all12Palaces).toHaveLength(12);
    // Index 0 must be Tý, Index 11 must be Hợi
    expect(context.chartFacts.all12Palaces[0].diaChi).toBe('Tý');
    expect(context.chartFacts.all12Palaces[11].diaChi).toBe('Hợi');
  });

  it('includes Can Chi, full palace relations, borrowed-star origin and a Sihua index', () => {
    const context = AnalysisContextBuilder.buildInitialAnalysisContext(createMockChart(), 'Mệnh');
    const menh = context.chartFacts.all12Palaces.find(palace => palace.palaceName === 'Mệnh');

    expect(menh).toMatchObject({
      canChi: 'Giáp Dần',
      thienCan: 'Giáp',
      relations: {
        xungChieu: { palaceName: 'Thiên Di', diaChi: 'Thân' },
        tamHop: [
          { palaceName: 'Tài Bạch', diaChi: 'Ngọ' },
          { palaceName: 'Quan Lộc', diaChi: 'Tuất' },
        ],
        nhiHop: { palaceName: 'Điền Trạch', diaChi: 'Hợi' },
        giapCung: [
          { palaceName: 'Phụ Mẫu', diaChi: 'Sửu' },
          { palaceName: 'Huynh Đệ', diaChi: 'Mão' },
        ],
      },
    });

    const tuTuc = context.chartFacts.all12Palaces.find(palace => palace.palaceName === 'Tử Tức');
    expect(tuTuc?.borrowedFrom).toEqual({ palaceName: 'Điền Trạch', diaChi: 'Hợi' });
    expect(tuTuc?.borrowedMainStars[0]).toContain('mượn từ Điền Trạch tại Hợi');

    expect(context.chartFacts.sihuaSummary).toEqual([
      expect.objectContaining({ starName: 'Tử Vi', type: 'Khoa', palaceName: 'Mệnh', diaChi: 'Dần' }),
      expect.objectContaining({ starName: 'Vũ Khúc', type: 'Lộc', palaceName: 'Tài Bạch', diaChi: 'Ngọ' }),
      expect.objectContaining({ starName: 'Liêm Trinh', type: 'Quyền', palaceName: 'Quan Lộc', diaChi: 'Tuất' }),
    ]);
  });

  it('preserves birth-time corrections, lunar conventions, Tieu Han and every auxiliary star', () => {
    const chart = createMockChart();
    Object.assign(chart.solarDate, {
      minute: 37,
      birthPlace: 'Đà Nẵng',
      longitude: 108.2,
      timezoneUsed: 7,
      eot: -3.25,
      longitudeOffset: 4.4,
      totalOffset: 1.15,
      trueSolarHour: 10,
      trueSolarMinute: 52,
      isHistoricalTimezoneApplied: true,
      isTrueSolarTimeApplied: true,
      earlyZiMode: 'same_day',
      leapMonthMode: 'none',
    });
    chart.lunarDate.isLeap = true;
    chart.lunarDate.monthForStarring = 6;
    chart.lunarDate.isEarlyZiAdjusted = true;
    chart.palaces[2]!.tieuHan = 'Tiểu hạn tại Mệnh';
    chart.palaces[2]!.auxStars.push({
      name: 'Tuần Không',
      category: 'other',
      nguHanh: 'Thổ',
      brightness: 'V',
      palaceIndex: 2,
    });

    const context = AnalysisContextBuilder.buildInitialAnalysisContext(chart);

    expect(context.chartFacts.birthDetails).toEqual(expect.objectContaining({
      solarTime: '11:37',
      solarMinute: 37,
      lunarMonthForStarring: 6,
      isLeapMonth: true,
      isEarlyZiAdjusted: true,
      earlyZiMode: 'same_day',
      leapMonthMode: 'none',
      birthPlace: 'Đà Nẵng',
      longitude: 108.2,
      timezoneUsed: 7,
      trueSolarTimeApplied: true,
      trueSolarTime: '10:52',
      eotMinutes: -3.25,
      longitudeOffsetMinutes: 4.4,
      totalOffsetMinutes: 1.15,
      historicalTimezoneApplied: true,
    }));

    const menh = context.chartFacts.all12Palaces.find(palace => palace.palaceName === 'Mệnh');
    expect(menh?.tieuHan).toBe('Tiểu hạn tại Mệnh');
    expect(menh?.auxStars.some(star => star.includes('Tuần Không') && star.includes('Vượng (V)'))).toBe(true);
    expect(context.chartFacts.dataScope.limitations.join(' ')).toContain('Không có bảng sao lưu niên');
  });

  it('can serialize a compact prompt without duplicating full palace snapshots', () => {
    const context = AnalysisContextBuilder.buildInitialAnalysisContext(createMockChart(), 'Mệnh');
    const fullJson = AnalysisContextBuilder.stringifyContext(context);
    const compactJson = AnalysisContextBuilder.stringifyContext(context, { compactForPrompt: true });

    expect(fullJson).toContain('"keyPalaces"');
    expect(compactJson).toContain('"all12Palaces"');
    expect(compactJson).toContain('"focusHighlights"');
    expect(compactJson).toContain('"referencedPalaces"');
    expect(compactJson).not.toContain('"keyPalaces"');
    expect(compactJson).not.toContain('"focusPalaces"');
    expect(compactJson).not.toContain('"targetPalace":');
    expect(compactJson).not.toContain('"tamHopPalaces":');
    expect(compactJson).not.toContain('"oppositePalace":');
  });
});
