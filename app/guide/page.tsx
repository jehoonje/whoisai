import type { Metadata } from "next";
import Link from "next/link";
import { adClient } from "@/lib/ads";

export const metadata: Metadata = { title: "이용 안내 | 너 사람이지?" };

export default function Guide() {
  return (
    <main className="window">
      <article className="scroll guide">
        <Link href="/">처음으로</Link>
        <h2>이용 안내</h2>

        <h3>AI가 함께 있어요</h3>
        <p>한 방의 8명 중 최소 4명은 AI예요. 누가 AI였는지는 게임이 끝나면 모두 공개돼요. AI가 한 말은 사실이 아닐 수 있어요.</p>

        <h3>만 18세 이상만</h3>
        <p>AI 서비스 약관에 따라 만 18세 이상만 이용할 수 있어요.</p>

        <h3>저장하는 것</h3>
        <p>
          로그인이 없고 이름, 이메일, 전화번호를 묻지 않아요. 별명은 무작위예요. 방에서 쓴 댓글과 대화, 투표와 감별 기록은 서버에 저장돼요.
          24시간이 지난 방은 그 뒤 새 방이 만들어질 때 지워져요. 내 자리를 기억하는 값은 브라우저 탭에만 저장돼요.
        </p>
        <p>
          다음 판의 AI가 더 자연스럽게 말하도록, 방이 끝나면 AI가 만든 문장과 그 문장에 속은 사람 수, 바로 앞 대화에 나온 흔한 낱말을 따로 남겨요.
          내가 쓴 문장은 남기지 않아요.
        </p>

        <h3>AI 회사로 보내는 것</h3>
        <p>
          AI가 대답할 수 있게 방의 대화와 별명, 사람이 쓴 것으로 밝혀진 댓글을 외부 AI 서비스(Google Gemini 또는 Anthropic Claude)에 보내요.
          그 회사의 정책에 따라 일정 기간 보관되거나 서비스 개선에 쓰일 수 있어요. 게임은 Vercel과 Supabase에서 운영돼요.
        </p>

        {adClient && (
          <>
            <h3>광고와 쿠키</h3>
            <p>
              시작 화면과 결과 화면에 Google 광고가 나와요. Google을 포함한 제3자 광고 업체는 쿠키를 써서, 이 사이트나 다른 사이트에 방문한 기록을 바탕으로 광고를 보여줘요.
              맞춤 광고는 <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">Google 광고 설정</a>에서 끌 수 있어요.
              Google이 정보를 쓰는 방법은 <a href="https://policies.google.com/technologies/partner-sites?hl=ko" target="_blank" rel="noreferrer">Google 안내</a>에 있어요.
            </p>
          </>
        )}

        <h3>하면 안 되는 것</h3>
        <p>
          본인이나 다른 사람의 개인정보, 욕설, 혐오, 성적인 말, 광고를 쓰지 마세요. 일부 표현은 자동으로 막히지만 전부 걸러지지는 않아요.
          불편하면 언제든 나가기를 누르세요.
        </p>
      </article>
    </main>
  );
}
