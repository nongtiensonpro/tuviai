import React, { useRef, useState } from 'react';
import type { BirthInfo, ZiweiChart } from '../../core/types/ZiweiTypes';
import {
  copyShareURL,
  downloadChartJson,
  downloadChartPng,
} from '../../services/ChartExportService';
import { Icon } from '../ui/Icon';

interface ExportMenuProps {
  chart: ZiweiChart;
  birthInfo?: BirthInfo | null;
}

export const ExportMenu: React.FC<ExportMenuProps> = ({ chart, birthInfo }) => {
  const menuRef = useRef<HTMLDetailsElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [hasError, setHasError] = useState(false);

  const closeMenu = () => {
    menuRef.current?.removeAttribute('open');
  };

  const report = (message: string, error = false) => {
    setStatus(message);
    setHasError(error);
  };

  const handlePng = async () => {
    setBusy(true);
    report('Đang tạo ảnh PNG...');
    try {
      await downloadChartPng(chart);
      report('Đã tải ảnh PNG của mệnh bàn.');
      closeMenu();
    } catch (error: unknown) {
      report(error instanceof Error ? error.message : 'Không thể xuất ảnh PNG.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleJson = () => {
    try {
      downloadChartJson(chart);
      report('Đã tải dữ liệu JSON của lá số.');
      closeMenu();
    } catch {
      report('Không thể xuất dữ liệu JSON.', true);
    }
  };

  const handlePrint = () => {
    report('Đang chuẩn bị bản in...');
    closeMenu();
    window.setTimeout(() => window.print(), 50);
  };

  const handleShare = async () => {
    if (!birthInfo) {
      report('Không có thông tin sinh để tạo liên kết chia sẻ.', true);
      return;
    }

    try {
      await copyShareURL(birthInfo);
      report('Đã sao chép liên kết. Liên kết chứa thông tin sinh, hãy chia sẻ cẩn thận.');
      closeMenu();
    } catch {
      report('Không thể sao chép liên kết trên trình duyệt này.', true);
    }
  };

  return (
    <div className="export-menu-wrap">
      <details ref={menuRef} className="export-menu">
        <summary className="btn btn-secondary btn-sm export-menu-trigger">
          <Icon name="download" size={16} />
          Xuất / chia sẻ
        </summary>
        <div className="export-menu-panel">
          <button type="button" className="export-option" onClick={handlePrint}>
            <Icon name="printer" size={16} />
            <span>
              <strong>In / lưu PDF</strong>
              <small>Bản in sáng, gọn, chỉ gồm mệnh bàn.</small>
            </span>
          </button>
          <button type="button" className="export-option" onClick={() => void handlePng()} disabled={busy}>
            <Icon name="download" size={16} />
            <span>
              <strong>{busy ? 'Đang tạo PNG...' : 'Tải ảnh PNG'}</strong>
              <small>Ảnh mệnh bàn để lưu hoặc gửi đi.</small>
            </span>
          </button>
          <button type="button" className="export-option" onClick={handleJson}>
            <Icon name="copy" size={16} />
            <span>
              <strong>Tải dữ liệu JSON</strong>
              <small>Chỉ chứa dữ liệu lá số, không có API key hay lịch sử AI.</small>
            </span>
          </button>
          <button type="button" className="export-option" onClick={() => void handleShare()}>
            <Icon name="share" size={16} />
            <span>
              <strong>Sao chép liên kết</strong>
              <small>Liên kết mã hóa thông tin sinh, không tự công khai lá số.</small>
            </span>
          </button>
        </div>
      </details>

      {status && (
        <p className={`export-status ${hasError ? 'is-error' : ''}`} role="status" aria-live="polite">
          {status}
        </p>
      )}
    </div>
  );
};
