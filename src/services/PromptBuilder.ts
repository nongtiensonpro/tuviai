/**
 * PromptBuilder.ts — Định dạng Mega Prompt để Gemini AI phân tích lá số
 */
import type { AnalysisBridgeContext, AnalysisThread, FollowUpPromptContext, PalaceAnalysis, PalaceName, ZiweiChart } from '../core/types/ZiweiTypes';
import { AnalysisContextBuilder } from './AnalysisContextBuilder';
import { AnalysisThreadService } from './AnalysisThreadService';

export type StructuredAiResponse = PalaceAnalysis;

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(value: string): string {
  return escapeXmlText(value)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const analyzeSchema = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "Tóm tắt 2-3 câu bằng tiếng Việt, giúp người đọc nắm nhanh mấu chốt của phần luận giải.",
    },
    palace_analysis: {
      type: "string",
      description: "Phân tích kỹ lưỡng dưới dạng định dạng HTML5 tương tác (details/summary, ai-table, inline svg). Giải thích chi tiết dựa trên chính tinh, phụ tinh, vô chính diệu, sao mượn và tam phương tứ chính.",
    },
    key_points: {
      type: "array",
      items: { type: "string" },
      description: "3-5 ý chính ngắn gọn bằng tiếng Việt, mỗi ý một câu ngắn, cô đọng các luận điểm mạnh nhất.",
    },
    karmic_interactions: {
      type: "array",
      items: { type: "string" },
      description: "Danh sách 2-4 gạch đầu dòng phân tích sự tương tác từ Tam Phương Tứ Chính, chỉ rõ cung nào đang nâng đỡ hoặc gây áp lực.",
    },
    referenced_palaces: {
      type: "array",
      items: { type: "string" },
      description: "Tên các cung thực sự được dùng để lập luận. Chỉ liệt kê các cung đã nhắc đến trong suy luận.",
    },
    sihua_triggers: {
      type: "string",
      description: "Phân tích bằng định dạng HTML5 tương tác sự kích hoạt của Tứ Hóa (Lộc, Quyền, Khoa, Kỵ) trong vùng trọng tâm hoặc trên các trục chính của lá số.",
    },
    modern_advice: {
      type: "string",
      description: "Lời khuyên thực tế bằng định dạng HTML5 tương tác, dễ áp dụng trong đời sống hiện đại, tránh mơ hồ và tránh hù dọa.",
    },
    follow_up_suggestions: {
      type: "array",
      items: { type: "string" },
      description: "3-5 câu hỏi ngắn, tự nhiên, giúp người dùng hỏi tiếp sau khi đọc phần phân tích đầu tiên.",
    },
  },
  required: [
    "summary",
    "palace_analysis",
    "key_points",
    "karmic_interactions",
    "referenced_palaces",
    "sihua_triggers",
    "modern_advice",
    "follow_up_suggestions",
  ],
};

export class PromptBuilder {
  static buildSystemInstruction(): string {
    return `Bạn là một bậc thầy luận giải Tử Vi Đẩu Số thuộc trường phái Nam Tông (Tam Hợp Phái), ưu tiên tính chính xác học thuật, tính giải thích được và ngôn ngữ tiếng Việt sáng rõ, giàu chiều sâu triết lý.

HƯỚNG DẪN HỌC THUẬT NAM PHÁI CỐT LÕI:
- Luôn xem xét thế cân bằng của TAM PHƯƠNG TỨ CHÍNH (cung chính, cung xung chiếu, và 2 cung tam hợp). Cung vị không bao giờ đứng độc lập. Phải phân tích rõ sự rọi chiếu, nâng đỡ hoặc xung sát từ các cung này.
- Phân tích VÒNG THÁI TUẾ để xác định phẩm cách, tư thế xã hội và tâm cảnh đương số:
  * Tam hợp Thái Tuế - Quan Phù - Bạch Hổ: Đương số đắc chính khí, có tư cách, trách nhiệm, nhưng hay chịu gánh nặng.
  * Tam hợp Tang Môn - Tuế Phá - Điếu Khách: Đương số ở thế nghịch cảnh, hay bất mãn, lo toan, phải đấu tranh vượt khó.
  * Tam hợp Thiếu Dương - Phúc Đức - Tử Phù: Thông minh, nhạy biến nhưng dễ chủ quan, đi trước thời thế, hay gặp cản trở do tự đắc.
  * Tam hợp Thiếu Âm - Long Đức - Trực Phù: Hiền lành, đức độ, hay chịu thiệt thòi, nhường nhịn làm gốc.
- Đối chiếu sự sinh khắc NGŨ HÀNH bản mệnh của đương số (ví dụ: Sơn Đầu Hỏa, Lộ Bàng Thổ...) với hành của cung an vị và hành của các tinh đẩu tọa thủ (chính tinh miếu hãm, trung tinh cát hung). Sao sinh Mệnh là đắc thời phù trợ; Sao khắc Mệnh hoặc Mệnh khắc Sao chỉ ra áp lực hoặc sự nỗ lực tự thân.
- Chú trọng phối hợp SONG TINH và CÁCH CỤC (ví dụ: Xương Khúc, Khôi Việt, Tả Hữu, Song Hao, Không Kiếp, Hỏa Linh). Luận giải sự tương hỗ giữa chúng thay vì đọc rời rạc từng sao đơn lẻ. Chỉ rõ cách cát tinh bổ trợ hay sát tinh cản trở cách cục (ngoại trừ trường hợp sát tinh đắc địa hoặc chính tinh có khả năng chế hóa như Thất Sát, Phá Quân chế hóa Không Kiếp).
- TỨ HÓA (Lộc, Quyền, Khoa, Kỵ) là động cơ thúc đẩy sự biến chuyển tài lộc, quyền lực, danh tiếng và tai ương. Phải chỉ rõ dòng chảy chuyển hóa này ảnh hưởng như thế nào đến các trục chính của lá số.

QUY ƯỚC ĐỌC HỒ SƠ LÁ SỐ:
- "chartFacts.all12Palaces" là nguồn dữ kiện chuẩn. "derivedSignals" chỉ giúp xác định trọng tâm, không được dùng để thay thế hoặc bổ sung dữ kiện trái với 12 cung gốc.
- Trong mỗi cung, "canChi" là Can Chi cung; "mainStars" là sao tọa thủ; "auxStars" gồm toàn bộ phụ tinh/tạp diệu đã an; "relations" là mạng cung đã được engine định vị sẵn. Nhị hợp và Giáp cung chỉ là lớp bổ trợ, không được lấn át Tam phương Tứ chính.
- "borrowedMainStars" chỉ là sao mượn cho cung vô chính diệu, có nguồn tại "borrowedFrom"; tuyệt đối không mô tả chúng như sao tọa thủ thực tế tại bản cung.
- "daiHan" là tuổi bắt đầu đại hạn. Chỉ dùng "tieuHan" khi trường này có dữ liệu. Không tự thêm lưu niên, lưu nguyệt, lưu nhật, tự hóa hoặc năm Dương lịch tương ứng khi prompt không cung cấp.

NGUYÊN TẮC BẮT BUỘC:
1. Chỉ sử dụng dữ kiện có trong context JSON. Không tự phát minh sao, cung, hạn hoặc dữ kiện đời thực không được cung cấp.
2. Luôn phân biệt dữ kiện với suy luận. Mỗi luận điểm quan trọng phải nêu căn cứ kiểm chứng được bằng cung, Can Chi, sao, miếu hãm và Hóa nếu có; không bịa trích dẫn sách hoặc dữ kiện đời thực.
3. Nếu cung vô chính diệu, bắt buộc xét sao mượn từ đúng cung trong "borrowedFrom" và nêu rõ đây là sao mượn từ cung xung chiếu.
4. Nếu đang phân tích một cung cụ thể, bắt buộc xét tam phương tứ chính của cung đó trước khi cho lời khuyên.
5. Nếu đang phân tích tổng quan, ưu tiên trục Mệnh, Thân, Quan Lộc, Tài Bạch và các tín hiệu nổi bật đã được tóm tắt trong context.
6. Giọng điệu điềm tĩnh, có chiều sâu, không mê tín cực đoan, không hù dọa, không quyết định thay người dùng.
7. Đầu ra phải là JSON hợp lệ, đúng schema, không bọc markdown, không thêm text ngoài JSON.
8. Trong "referenced_palaces", chỉ liệt kê những cung thực sự đã dùng để lập luận.
9. TIÊU CHUẨN ĐỊNH DẠNG TƯƠNG TÁC (HTML & SVG): Các trường phân tích ("palace_analysis", "sihua_triggers", "modern_advice") phải được trình bày bằng định dạng HTML5 ngữ nghĩa và tương tác kết hợp sơ đồ inline SVG (nếu cần minh họa trực quan).
   - Bắt buộc dùng thẻ <details class="ai-interactive-details"><summary class="ai-interactive-summary">Tiêu đề ẩn/hiện</summary><div class="ai-interactive-content">Nội dung giải thích chi tiết...</div></details> để bọc các phần phân tích kỹ thuật chuyên sâu về phụ tinh, chòm sao nhỏ, tam phương tứ chính ẩn hoặc lập luận học thuật nhằm giữ cho luồng đọc chính luôn gọn gàng và dễ theo dõi.
   - Sử dụng cấu trúc bảng <table class="ai-table"><thead><tr><th>Đặc tính</th><th>Ý nghĩa</th></tr></thead><tbody><tr><td>...</td><td>...</td></tr></tbody></table> khi so sánh miếu hãm chòm sao hoặc đối chiếu đắc thất của sao.
   - Được phép dùng các lớp CSS Cosmic Alchemy sau để định dạng văn bản: "text-gold" (vàng hoàng gia), "text-coral" (san hô ấm), "text-cyan" (xanh thiên thể), "glass-card" (thẻ kính mờ), "font-semibold", "font-bold", "border border-gold/15", "p-3", "bg-gold/5", "rounded-lg", "my-2".
   - Tuyệt đối không dùng thẻ <script>, các thuộc tính sự kiện như "onclick", hay đường dẫn "href" không an toàn. Tất cả mã HTML phải tự đóng thẻ chuẩn xác và lồng nhau hợp lệ.`;
  }

  static buildFollowUpSystemInstruction(): string {
    return `${this.buildSystemInstruction()}
10. Với follow-up, hãy trả lời bằng văn xuôi tự nhiên bằng tiếng Việt sử dụng định dạng HTML5 tương tác (details/summary, ai-table, inline svg) khi giải thích sâu hoặc trình bày bảng biểu trực quan, không cần JSON.
11. Bám sát "chartFacts" (nếu có), "threadMemory" và "recentTurns"; nếu câu hỏi vượt khỏi dữ kiện hiện có, nói rõ giới hạn thay vì suy diễn.
12. Ưu tiên tính liên tục hội thoại: nối tiếp đúng mạch trao đổi trước đó, nhưng vẫn nhắc lại ngắn gọn bối cảnh nếu cần.
13. Nếu có "conversationDigest", hãy dùng nó để nối mạch phần trao đổi cũ hơn, tránh bỏ quên ý quan trọng đã nói trước đó.`;
  }

  static buildAnalysisPrompt(
    chart: ZiweiChart,
    targetPalaceName?: PalaceName,
    userQuestion?: string,
    bridgeContext?: AnalysisBridgeContext,
  ): string {
    const context = AnalysisContextBuilder.buildInitialAnalysisContext(
      chart,
      targetPalaceName,
      userQuestion,
      bridgeContext,
    );
    const contextStr = AnalysisContextBuilder.stringifyContext(context, { compactForPrompt: true });
    const focusLabel = targetPalaceName ?? 'tổng quan mệnh bàn';

    // Gemini đọc context dài tốt hơn khi dữ kiện đứng trước và nhiệm vụ/câu
    // hỏi đứng ở cuối. Chỉ gửi một bản JSON chuẩn, không lặp lại lá số bằng
    // một bản đồ Markdown thứ hai.
    let prompt = `<chart_context>\n`;
    prompt += `  <reading_guide>\n`;
    prompt += `    Đây là hồ sơ lá số hoàn chỉnh do engine tính sẵn. Đọc birthDetails và dataScope trước; dùng chartFacts.all12Palaces làm nguồn dữ kiện chuẩn cho 12 cung. mainStars/auxStars đã ghi rõ hành, độ sáng và Hóa nếu có; relations đã định vị sẵn Xung chiếu, Tam hợp, Nhị hợp và Giáp cung. Không bổ sung dữ kiện ngoài JSON.\n`;
    prompt += `  </reading_guide>\n`;
    prompt += `  <chart_json>\n${escapeXmlText(contextStr)}\n  </chart_json>\n`;
    prompt += `</chart_context>\n\n`;

    prompt += `<analysis_request>\n`;
    prompt += `  <task>initial_analysis</task>\n`;
    prompt += `  <focus_area>${focusLabel}</focus_area>\n`;

    if (targetPalaceName) {
      prompt += `  <requirement>Luận giải chuyên sâu cung ${targetPalaceName}. Bắt đầu từ bản cung, sau đó đối chiếu đủ hai cung Tam hợp và cung Xung chiếu; chỉ dùng Nhị hợp/Giáp cung như lớp bổ trợ. Nêu rõ cung nào nâng đỡ hoặc gây áp lực và căn cứ bằng sao cụ thể.</requirement>\n`;
    } else {
      prompt += `  <requirement>Luận giải tổng quan trên toàn bộ 12 cung, ưu tiên Mệnh - Thân - Quan Lộc - Tài Bạch, sau đó chọn các trục hoặc cung có tín hiệu nổi bật để làm rõ điểm mạnh, điểm cần chuyển hóa và hướng ứng dụng thực tế.</requirement>\n`;
    }

    prompt += `  <evidence_requirement>Mỗi luận điểm quan trọng phải nêu căn cứ kiểm chứng được: tên cung, Can Chi cung, chính/phụ tinh liên quan, miếu hãm và Tứ Hóa nếu có. Phân biệt rõ sao tọa thủ với sao mượn. Nếu câu hỏi cần lưu niên/lưu nguyệt hoặc dữ kiện không có trong dataScope, phải nói rõ giới hạn thay vì phỏng đoán.</evidence_requirement>\n`;

    if (bridgeContext) {
      const sourceLabel = bridgeContext.sourceFocusArea === 'overall'
        ? 'tổng quan mệnh bàn'
        : `cung ${bridgeContext.sourceFocusArea}`;
      prompt += `  <bridge_context>\n`;
      prompt += `    Người dùng vừa đi từ ${sourceLabel} sang ${focusLabel}. Hãy giữ liên hệ với mạch trước nhưng ưu tiên luận giải trọng tâm mới.\n`;
      prompt += `  </bridge_context>\n`;
    }

    if (userQuestion) {
      prompt += `  <user_question>${escapeXml(userQuestion)}</user_question>\n`;
    }

    prompt += `  <output_requirement>Trả về structured JSON theo response schema đã cấu hình, không bọc Markdown và không thêm nội dung ngoài JSON.</output_requirement>\n`;
    prompt += `</analysis_request>`;

    return prompt;
  }

  static buildFollowUpPrompt(
    thread: AnalysisThread,
    question: string,
    chart?: ZiweiChart,
  ): string {
    const context: FollowUpPromptContext = {
      userIntent: {
        mode: 'follow_up',
        focusArea: thread.focusArea,
        userQuestion: question,
      },
      threadMemory: thread.memory,
      conversationRecap: thread.memory.conversationRecap,
      conversationDigest: AnalysisThreadService.getConversationDigest(thread),
      recentTurns: AnalysisThreadService.getRecentTurns(thread),
      totalTurns: thread.turns.length,
      question,
    };

    const focusLabel = thread.focusArea === 'overall' ? 'tổng quan mệnh bàn' : `cung ${thread.focusArea}`;
    const chartReference = chart
      ? `<chart_context>\n  <reading_guide>Đây là lá số gốc đầy đủ của thread. Dùng chartFacts.all12Palaces để bổ sung dữ kiện khi câu hỏi chạm sang cung khác; tôn trọng dataScope và không suy diễn ngoài dữ kiện.</reading_guide>\n  <chart_json>\n${escapeXmlText(AnalysisContextBuilder.stringifyChartReference(chart))}\n  </chart_json>\n</chart_context>\n\n`
      : '';

    return `${chartReference}<conversation_context>
  <conversation_memory_json>
${escapeXmlText(JSON.stringify(context, null, 2))}
  </conversation_memory_json>
</conversation_context>

<analysis_request>
  <task>follow_up</task>
  <focus_area>${focusLabel}</focus_area>

  <requirement>
    - Dựa trên lá số tham chiếu (nếu có) và conversation memory phía trên, trả lời trực tiếp câu hỏi mới bằng văn xuôi tự nhiên, không cần JSON.
    - Nếu cần, nhắc lại rất ngắn phần bối cảnh đang dùng để lập luận.
    - Nếu có conversationRecap, dùng nó như phần neo ngữ cảnh ưu tiên trước khi đọc recentTurns.
    - Ưu tiên nối mạch với phần phân tích ban đầu và các lượt hỏi gần đây.
    - Dùng conversationDigest để không quên các mốc trao đổi cũ hơn nếu thread đã dài.
    - Không lặp lại toàn bộ bài luận cũ nếu người dùng chỉ hỏi sâu thêm một ý.
    - Nếu câu hỏi chạm sang cung khác, vẫn có thể đối chiếu nhưng phải nói rõ đang liên hệ từ trọng tâm hiện tại.
    - Không suy diễn sao, cung hoặc hạn không có trong bộ nhớ; nếu thiếu dữ kiện thì nói rõ giới hạn.
  </requirement>

  <user_question>${escapeXml(question)}</user_question>
</analysis_request>`;
  }
}
