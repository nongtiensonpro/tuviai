import { getNamCanChi, getYearCanChi } from '../src/core/calendar/LunarConverter';
import { buildPalaces } from '../src/core/astrology/PalaceCalculator';
import { placeLucCatTinh } from '../src/core/astrology/AuxStarEngine';
import { placeAllMinorStars } from '../src/core/astrology/MinorStarEngine';

function buildCompletedPalaces(year: number, month: number, day: number, hourChiIdx: number, gender: 'Nam' | 'Nữ', cuc: number = 4) {
  const namCanChi = getNamCanChi(year);
  const yearCanChi = getYearCanChi(year);
  const basePalaces = buildPalaces(2, namCanChi, yearCanChi.canIndex);
  const withCat = placeLucCatTinh(basePalaces, month, yearCanChi.canIndex, hourChiIdx);
  const completedPalaces = placeAllMinorStars(
    withCat,
    yearCanChi.canIndex,
    yearCanChi.chiIndex,
    month,
    day,
    hourChiIdx,
    gender,
    cuc
  );
  return { completedPalaces, yearCanChi };
}

describe('MinorStarVerification - Phase 1', () => {
  it('an Đẩu Quân đúng theo công thức: (yearChiIdx - month + 1 + hourChiIdx + 24) % 12', () => {
    // Năm Ất Hợi 1995 (chi index = 11), sinh tháng 4, giờ Tỵ (5)
    // dauQuan = (11 - 4 + 1 + 5 + 24) % 12 = 13 % 12 = 1 (Sửu)
    const { completedPalaces } = buildCompletedPalaces(1995, 4, 15, 5, 'Nam');
    expect(completedPalaces[1]?.auxStars.some(s => s.name === 'Đẩu Quân')).toBe(true);

    // Năm Kỷ Mão 1999 (chi index = 3), sinh tháng 8, giờ Mão (3)
    // dauQuan = (3 - 8 + 1 + 3 + 24) % 12 = 23 % 12 = 11 (Hợi)
    const { completedPalaces: p1999 } = buildCompletedPalaces(1999, 8, 15, 3, 'Nam');
    expect(p1999[11]?.auxStars.some(s => s.name === 'Đẩu Quân')).toBe(true);
  });

  it('an Thiên Vu theo tháng sinh: 1/5/9 Tỵ, 2/6/10 Thân, 3/7/11 Dần, 4/8/12 Hợi', () => {
    const expectedByMonth = [5, 8, 2, 11, 5, 8, 2, 11, 5, 8, 2, 11];

    for (let month = 1; month <= 12; month++) {
      const { completedPalaces } = buildCompletedPalaces(1995, month, 15, 5, 'Nam');
      const thienVuPalaces = completedPalaces
        .filter(palace => palace.auxStars.some(star => star.name === 'Thiên Vu'))
        .map(palace => palace.chiIndex);

      expect(thienVuPalaces).toEqual([expectedByMonth[month - 1]]);
    }
  });

  it('chỉ an Thiên Diêu một lần; Thiên Riêu là alias, không phải sao thứ hai', () => {
    // Tháng 4 -> 4 - 1 + 1 = 4 (Thìn)
    const { completedPalaces } = buildCompletedPalaces(1995, 4, 15, 5, 'Nam');
    expect(completedPalaces[4]?.auxStars.some(s => s.name === 'Thiên Diêu')).toBe(true);

    // Tháng 8 -> 8 - 1 + 1 = 8 (Thân)
    const { completedPalaces: p1999 } = buildCompletedPalaces(1999, 8, 15, 3, 'Nam');
    expect(p1999[8]?.auxStars.some(s => s.name === 'Thiên Diêu')).toBe(true);

    expect(completedPalaces.flatMap(palace => palace.auxStars).filter(star => star.name === 'Thiên Riêu')).toHaveLength(0);
    expect(p1999.flatMap(palace => palace.auxStars).filter(star => star.name === 'Thiên Riêu')).toHaveLength(0);
  });

  it('giữ Ân Quang/Thiên Quý đối xứng qua trục Sửu–Mùi cho mọi giờ và ngày sinh', () => {
    for (let hourChiIdx = 0; hourChiIdx < 12; hourChiIdx++) {
      for (let day = 1; day <= 30; day++) {
        const { completedPalaces } = buildCompletedPalaces(1995, 4, day, hourChiIdx, 'Nam');
        const anQuangIdx = completedPalaces.findIndex(palace => palace.auxStars.some(star => star.name === 'Ân Quang'));
        const thienQuyIdx = completedPalaces.findIndex(palace => palace.auxStars.some(star => star.name === 'Thiên Quý'));
        const vanKhucIdx = (4 + hourChiIdx) % 12;
        const expectedThienQuyIdx = ((vanKhucIdx - day + 2) % 12 + 12) % 12;

        expect(anQuangIdx).toBeGreaterThanOrEqual(0);
        expect(thienQuyIdx).toBe(expectedThienQuyIdx);
        expect(thienQuyIdx).toBe((2 - anQuangIdx + 12) % 12);
      }
    }
  });

  it('verify Thiên Quan/Phúc ở Can Ất', () => {
    // Năm Ất Hợi 1995 (can index = 1)
    // Thiên Quan = Thìn (4), Thiên Phúc = Thân (8)
    const { completedPalaces } = buildCompletedPalaces(1995, 4, 15, 5, 'Nam');
    expect(completedPalaces[4]?.auxStars.some(s => s.name === 'Thiên Quan')).toBe(true);
    expect(completedPalaces[8]?.auxStars.some(s => s.name === 'Thiên Phúc')).toBe(true);
  });

  it('verify Lưu Hà ở Can Đinh/Canh theo phái Thái Thứ Lang', () => {
    // Can Đinh 1987 (can index = 3) -> Lưu Hà = Thìn (4)
    const { completedPalaces: pĐinh } = buildCompletedPalaces(1987, 4, 15, 5, 'Nam');
    expect(pĐinh[4]?.auxStars.some(s => s.name === 'Lưu Hà')).toBe(true);

    // Can Canh 1990 (can index = 6) -> Lưu Hà = Thân (8)
    const { completedPalaces: pCanh } = buildCompletedPalaces(1990, 4, 15, 5, 'Nam');
    expect(pCanh[8]?.auxStars.some(s => s.name === 'Lưu Hà')).toBe(true);
  });

  describe('Milestone 3 - New Natal Stars (15 stars)', () => {
    it('verify Vòng Tướng Tinh cho tuổi Ất Hợi 1995 (khởi tại Mão)', () => {
      // Ất Hợi 1995: Chi Hợi (11) -> tam hợp Hợi Mão Mùi -> Tướng Tinh khởi tại Mão (3)
      const { completedPalaces } = buildCompletedPalaces(1995, 4, 15, 5, 'Nam');
      
      expect(completedPalaces[3]?.auxStars.some(s => s.name === 'Tướng Tinh')).toBe(true);
      expect(completedPalaces[4]?.auxStars.some(s => s.name === 'Phan An')).toBe(true);
      expect(completedPalaces[6]?.auxStars.some(s => s.name === 'Tức Thần')).toBe(true);
      expect(completedPalaces[9]?.auxStars.some(s => s.name === 'Tai Sát')).toBe(true);
      expect(completedPalaces[10]?.auxStars.some(s => s.name === 'Thiên Sát')).toBe(true);
      expect(completedPalaces[11]?.auxStars.some(s => s.name === 'Chỉ Bối')).toBe(true);
      expect(completedPalaces[1]?.auxStars.some(s => s.name === 'Nguyệt Sát')).toBe(true);
      expect(completedPalaces[2]?.auxStars.some(s => s.name === 'Vong Thần')).toBe(true);
    });

    it('verify Lưu Niên Văn Tinh theo Can năm (Thiên Khố không còn an theo Can)', () => {
      // Can Ất (1) -> Văn Tinh ở Ngọ (6)
      const { completedPalaces: p1995 } = buildCompletedPalaces(1995, 4, 15, 5, 'Nam');
      expect(p1995[6]?.auxStars.some(s => s.name === 'Lưu Niên Văn Tinh')).toBe(true);

      // Can Kỷ (5) -> Văn Tinh ở Dậu (9)
      const { completedPalaces: p1999 } = buildCompletedPalaces(1999, 8, 15, 3, 'Nam');
      expect(p1999[9]?.auxStars.some(s => s.name === 'Lưu Niên Văn Tinh')).toBe(true);
    });

    it('an Thiên Khố theo tháng sinh: tháng 1 Dần(2), đếm nghịch', () => {
      for (let month = 1; month <= 12; month++) {
        const { completedPalaces } = buildCompletedPalaces(1995, month, 15, 5, 'Nam');
        const expectedIdx = ((3 - month) % 12 + 12) % 12;
        const thienKhoPalaces = completedPalaces
          .filter(palace => palace.auxStars.some(star => star.name === 'Thiên Khố'))
          .map(palace => palace.chiIndex);

        expect(thienKhoPalaces).toEqual([expectedIdx]);
      }
    });

    it('an Nguyệt Giải theo cặp tháng: Thân, Tuất, Tý, Dần, Thìn, Ngọ', () => {
      const expectedByMonth = [8, 8, 10, 10, 0, 0, 2, 2, 4, 4, 6, 6];

      for (let month = 1; month <= 12; month++) {
        const { completedPalaces } = buildCompletedPalaces(1995, month, 15, 5, 'Nam');
        const nguyetGiaiPalaces = completedPalaces
          .filter(palace => palace.auxStars.some(star => star.name === 'Nguyệt Giải'))
          .map(palace => palace.chiIndex);

        expect(nguyetGiaiPalaces).toEqual([expectedByMonth[month - 1]]);
      }
    });

    it('an Thiên Nguyệt đủ 12 tháng theo bảng Tân Biên/Trung Hoa', () => {
      const expectedByMonth = [10, 5, 4, 2, 7, 3, 11, 7, 2, 6, 10, 2];

      for (let month = 1; month <= 12; month++) {
        const { completedPalaces } = buildCompletedPalaces(1995, month, 15, 5, 'Nam');
        const thienNguyetPalaces = completedPalaces
          .filter(palace => palace.auxStars.some(star => star.name === 'Thiên Nguyệt'))
          .map(palace => palace.chiIndex);

        expect(thienNguyetPalaces).toEqual([expectedByMonth[month - 1]]);
      }
    });

    it('verify các sao an theo Tháng sinh âm lịch', () => {
      // Tháng 4 âm lịch (tuổi Ất Hợi)
      // Nguyệt Giải ở Tuất (10), Âm Sát ở Thân (8), Thiên Nguyệt ở Dần (2)
      const { completedPalaces: p1995 } = buildCompletedPalaces(1995, 4, 15, 5, 'Nam');
      expect(p1995[10]?.auxStars.some(s => s.name === 'Nguyệt Giải')).toBe(true);
      expect(p1995[8]?.auxStars.some(s => s.name === 'Âm Sát')).toBe(true);
      expect(p1995[2]?.auxStars.some(s => s.name === 'Thiên Nguyệt')).toBe(true);
      expect(p1995.flatMap(p => p.auxStars).some(s => s.name === 'Nguyệt Yếm')).toBe(false);
      expect(p1995.flatMap(p => p.auxStars).some(s => s.name === 'Nguyệt Hình')).toBe(false);

      // Tháng 8 âm lịch (tuổi Kỷ Mão)
      // Nguyệt Giải ở Dần (2), Âm Sát ở Tý (0), Thiên Nguyệt ở Mùi (7)
      const { completedPalaces: p1999 } = buildCompletedPalaces(1999, 8, 15, 3, 'Nam');
      expect(p1999[2]?.auxStars.some(s => s.name === 'Nguyệt Giải')).toBe(true);
      expect(p1999[0]?.auxStars.some(s => s.name === 'Âm Sát')).toBe(true);
      expect(p1999[7]?.auxStars.some(s => s.name === 'Thiên Nguyệt')).toBe(true);

      // Tháng 9 Thiên Nguyệt ở Dần (2); tháng 11 Thiên Nguyệt ở Tuất (10)
      const pMonth9 = buildCompletedPalaces(1995, 9, 15, 5, 'Nam').completedPalaces;
      const pMonth11 = buildCompletedPalaces(1995, 11, 15, 5, 'Nam').completedPalaces;
      expect(pMonth9[2]?.auxStars.some(s => s.name === 'Thiên Nguyệt')).toBe(true);
      expect(pMonth11[10]?.auxStars.some(s => s.name === 'Thiên Nguyệt')).toBe(true);
    });
  });
});
