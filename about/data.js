// 벌티 소개 페이지 내용. 이 파일만 고치면 모든 페이지에 반영된다.
// 빈칸('')으로 두면 페이지에 점선 "빈칸" 상자가 나온다. 따옴표 안에 글을 넣으면 된다.
// 줄을 바꾸고 싶으면 글 안에 \n 을 넣는다.
//
// 사진과 로고: about/img 폴더에 파일을 올리고, 그 파일 이름을 적는다.
// 예) logo: 'logo.png'  /  photo: '2025-stage.png'
// 사진은 전부 png로 올린다.
// 파일 이름은 영어, 숫자, - 로만 짓는 게 안전하다.
// 비워 두면 점선 "사진 넣을 자리" 상자가 나온다.

export const SHOW = {
  title: '2026 버라이어티 쇼',
  subtitle: 'Anchor Point', // 올해 벌티 전체 주제
  question: '우리의 기준은 어디이며, 영혼의 닻을 어디에 내려야 하는가', // 주제 아래 한 줄
  date: '2026년 12월 28일',
  place: '한동대학교 효암 채플',
  logo: '',     // 벌티 로고. 첫 화면 왼쪽에 크게 나온다 (배경 투명한 png가 좋다)
  poster: '',   // 공연 포스터. 첫 화면 오른쪽에 나온다
  // 왼쪽 위 메뉴줄 로고. images/logo/ 폴더에 그림을 올리고 파일 이름만 적는다 (예: '헤더로고.png')
  // 비어 있으면 지금처럼 '2026 버라이어티 쇼' 글자가 나온다. 배경 투명한 흰색 로고가 메뉴줄(진한 파랑)에 잘 보인다
  headerLogo: '',
};

// 대표 말씀 (성경 구절). '대표 말씀' 칸 맨 위에 나온다
export const VERSE = {
  text: '우리가 이 소망이 있는 것은 영혼의 닻 같아서 튼튼하고 견고하여 휘장 안에 들어 가나니',
  ref: '히브리서 6:19',
};

// 대표 말씀 아래 인사말 (교장 선생님, 담당 선생님 등). 비워 두면 안 나온다
export const GREETING = {
  name: '',  // 예: '서지훈'
  role: '',  // 예: '벌티 담당 선생님'
  photo: '', // 프로필 사진 (세로 사진, 2000 x 2600 비율이 가장 잘 맞는다)
  text: '',
};

// 벌티 역사
// intro: 역사 맨 위에 크게 나오는 한두 줄 / text: 그 아래 설명
// finale: 타임라인 아래 마지막 문단
export const HISTORY_INTRO = {
  intro: '',
  text: '',
  finale: '',
};

// 시기별 타임라인. 위에서부터 오래된 순서로. 시기를 더 넣거나 빼도 된다.
// period: 시기 제목 (예: '2015년 ~ 2019년') / desc: 그 시기 설명
// posters: 그 시기의 포스터들. 옆으로 계속 이어진다
//   photo: 포스터 파일 / title: 그해 벌티 제목 / year: 연도
export const HISTORY = [
  {
    period: '',
    desc: '',
    posters: [
      { photo: '', title: '', year: '' },
      { photo: '', title: '', year: '' },
      { photo: '', title: '', year: '' },
    ],
  },
  {
    period: '',
    desc: '',
    posters: [
      { photo: '', title: '', year: '' },
      { photo: '', title: '', year: '' },
    ],
  },
  {
    period: '2026년',
    desc: '',
    posters: [
      { photo: '', title: '', year: '2026' },
    ],
  },
];

// 팀 소개. 순서대로 나온다.
// what: 하는 일 / leaders: 팀장 / members: 팀원 (이름은 쉼표로 구분)
// byGrade: 학년마다 사람이 따로 있을 때 (학년리더 팀). 여기 적은 이름은 학년 페이지에도 나온다.
// 팀원 없이 leaders만 있으면 "담당"으로 나온다. wide: true 면 카드가 넓게 나온다.
export const TEAMS = [
  {
    name: '디렉터',
    what: '선생님 & 리더 소통',
    leaders: '김수흔',
  },
  {
    name: '부디렉터',
    wide: true,
    what: '스케줄 관리, 공연 세팅, 프로그램 편성, 영성 기도회, 조명, 진행, 스탭 영상, 브로셔 제작, 굿즈 제작, 장비 총괄 관리',
    members: '박현동, 이보리, 이해온, 이해인, 정하은',
  },
  {
    name: '학년 리더',
    what: '공연 아이템, 의상, 학년 소품, 대본, 학년 관리, 학년 영상 및 오디오 제작',
    byGrade: {
      7: '구하영, 김수인, 김영서, 박하준, 송연우, 이성은, 전동준',
      8: '김수현, 김찬양, 박주아, 박지호, 오가영, 오유민, 황태현',
      9: '김라엘, 김지완, 박별, 박성민, 장하은, 최로아, 최주영',
      10: '김은수, 데이사라, 이건희, 정다혜, 최고은, 한승수',
    },
  },
  {
    name: '홍보 / 촬영 영상 / 현장 데코',
    what: '홍보 영상(1~2개) 및 오프닝, 현수막, 현장 포토존, 현장 데코',
    leaders: '박지수, 장우성',
    members: '김강현, 김서희, 김수아, 김주니, 김하율, 박예하, 이시은, 한서현',
  },
  {
    name: '펀드 기획 판매',
    what: '메뉴 선정, 펀드 홍보, 판매, 배달, 수익',
    leaders: '남진후, 박이음',
    members: '김성준, 박하온, 서윤성, 이재휼, 임사랑, 정하연, 천현석, 최하진',
  },
];

// 학년별 내용. 7~12학년.
// 학년 페이지 순서: 학년 주제·대표 사진 > 무대 소개 > 등장인물 > 학년 역할 > 학년 리더 > 사진
// 학년 페이지는 그 학년 학생들이 먼저 보이고, 학년 리더(윗학년)는 뒤쪽에 나온다.
//
// theme: 주제 (학년 페이지 맨 위 큰 글씨, 첫 화면 학년 카드에도 나온다)
// themeMore: 주제 설명 (학년 페이지에서 주제 바로 밑에 작게 나온다). 줄을 바꾸려면 \n
// story: 무대 소개 (대략적인 시놉시스) / cover: 학년 페이지 맨 위 큰 사진 (가로 사진, 그 학년 사진)
// reps: 학년 대표. 그 학년을 대표하는 학생 두 명. name(이름), role(역할, 이름 아래 작게 나온다), photo(얼굴 사진), text(각오)
//   이름을 누르면 얼굴 사진과 각오가 뜬다
// leaders: 학년 리더. photo는 단체 사진(가로).
//   people: 리더 한 명씩. name(이름), nick(닉네임, 이름 아래 작게 나온다), photo(단체 사진에서 얼굴만 자른 사진), text(각오)
//   이름을 누르면 얼굴 사진과 각오가 뜬다. people을 비워 두면 팀 소개(TEAMS)의 학년 리더 명단이 이름만 나온다
// photos: 연습 사진 모음. photo(파일)와 caption(사진 밑 설명). 개수 자유
// 학부모들이 사진마다 댓글을 달 수 있다. 사진 파일 이름을 나중에 바꾸면 그 사진의 댓글은 안 보이게 된다
function emptyGrade() {
  return {
    theme: '',
    themeMore: '',
    story: '',
    cover: '',
    reps: [
      { name: '', role: '', photo: '', text: '' },
      { name: '', role: '', photo: '', text: '' },
    ],
    leaders: { photo: '', people: [] },
    photos: [
      { photo: '', caption: '' },
      { photo: '', caption: '' },
      { photo: '', caption: '' },
      { photo: '', caption: '' },
    ],
  };
}

// 학년 연습 사진은 images/학년사진/<학년>/ 폴더에 png로 올린다.
// 파일 이름 규칙: <학년>_사진_<번호>.png (예: 7_사진_1.png)
// 규칙대로 올렸으면 G(학년, '') 따옴표 안에 번호만 적으면 된다. 예) G(7, '1') 은 7_사진_1.png
// 다른 이름으로 올렸으면 파일 이름을 .png까지 그대로 적는다.
// 따옴표가 비어 있으면 페이지에 점선 '사진 넣을 자리'가 나온다. 칸을 더 늘리려면 줄을 복사해서 번호만 바꾸면 된다.
const G = (grade, file) => {
  const f = String(file || '').trim();
  if (!f) return '';
  const name = /^\d+$/.test(f) ? grade + '_사진_' + f + '.png' : f;
  return '../images/학년사진/' + grade + '/' + name;
};

// 학년 리더 사진은 images/학년리더/<학년>/ 폴더에 png로 올린다.
// 단체 사진은 '단체.png', 얼굴만 자른 사진은 '<이름>.png' 로 올리고, L(학년, '') 따옴표 안에 파일 이름을 적는다.
// 예) L(7, '단체.png'), L(7, '구하영.png')
const L = (grade, file) => {
  const f = String(file || '').trim();
  return f ? '../images/학년리더/' + grade + '/' + f : '';
};

export const GRADES = {
  7: {
    ...emptyGrade(),
    theme: '믿음의 사람들',
    themeMore: '우리의 Anchor Point: 믿음\n우리의 신앙 생활에서 중요한 Anchor Point의 믿음에 대해 소개하는 장\n키워드: 믿음 / 말씀: 히브리서 11장\n자녀에게 이야기해 주는 믿음의 사람들 이야기',
    leaders: {
      photo: L(7, ''), // 학년 리더 단체 사진. 예) L(7, '단체.png')
      people: [
        { name: '구하영', nick: '', photo: L(7, ''), text: '' },
        { name: '김수인', nick: '', photo: L(7, ''), text: '' },
        { name: '김영서', nick: '', photo: L(7, ''), text: '' },
        { name: '박하준', nick: '', photo: L(7, ''), text: '' },
        { name: '송연우', nick: '', photo: L(7, ''), text: '' },
        { name: '이성은', nick: '', photo: L(7, ''), text: '' },
        { name: '전동준', nick: '', photo: L(7, ''), text: '' },
      ],
    },
    photos: [
      { photo: G(7, ''), caption: '' }, // 7_사진_1.png (숫자 1만 적어도 된다)
      { photo: G(7, ''), caption: '' }, // 7_사진_2.png
      { photo: G(7, ''), caption: '' }, // 7_사진_3.png
      { photo: G(7, ''), caption: '' }, // 7_사진_4.png
    ],
  },
  8: {
    ...emptyGrade(),
    theme: '우리의 Anchor Point: 말씀',
    themeMore: '우리의 신앙 생활에서 중요한 Anchor Point의 말씀(자라감)에 대해 소개하는 장\n키워드: 말씀 / 말씀: 히브리서 5~6장, 시편 1편 1~4절\n말씀으로 자라감의 중요성, 말씀으로 선악을 분별하여 복의 자리에 있는 그리스도인',
    leaders: {
      photo: L(8, ''), // 학년 리더 단체 사진. 예) L(8, '단체.png')
      people: [
        { name: '김수현', nick: '', photo: L(8, ''), text: '' },
        { name: '김찬양', nick: '', photo: L(8, ''), text: '' },
        { name: '박주아', nick: '', photo: L(8, ''), text: '' },
        { name: '박지호', nick: '', photo: L(8, ''), text: '' },
        { name: '오가영', nick: '', photo: L(8, ''), text: '' },
        { name: '오유민', nick: '', photo: L(8, ''), text: '' },
        { name: '황태현', nick: '', photo: L(8, ''), text: '' },
      ],
    },
    photos: [
      { photo: G(8, ''), caption: '' }, // 8_사진_1.png (숫자 1만 적어도 된다)
      { photo: G(8, ''), caption: '' }, // 8_사진_2.png
      { photo: G(8, ''), caption: '' }, // 8_사진_3.png
      { photo: G(8, ''), caption: '' }, // 8_사진_4.png
    ],
  },
  9: {
    ...emptyGrade(),
    theme: '우리의 Anchor Point를 위해 해야 되는 것: 모든 무거운 것과 얽매이기 쉬운 죄를 벗어버리는 것',
    themeMore: '우리의 Anchor Point의 소망으로 나아가기 위해 해야 하는 것들\n키워드: 우리의 우상 / 말씀: 히브리서 2장 1절, 10장, 12장\n서로에게 하는 권면: 우상을 버리고!',
    leaders: {
      photo: L(9, ''), // 학년 리더 단체 사진. 예) L(9, '단체.png')
      people: [
        { name: '김라엘', nick: '', photo: L(9, ''), text: '' },
        { name: '김지완', nick: '', photo: L(9, ''), text: '' },
        { name: '박별', nick: '', photo: L(9, ''), text: '' },
        { name: '박성민', nick: '', photo: L(9, ''), text: '' },
        { name: '장하은', nick: '', photo: L(9, ''), text: '' },
        { name: '최로아', nick: '', photo: L(9, ''), text: '' },
        { name: '최주영', nick: '', photo: L(9, ''), text: '' },
      ],
    },
    photos: [
      { photo: G(9, ''), caption: '' }, // 9_사진_1.png (숫자 1만 적어도 된다)
      { photo: G(9, ''), caption: '' }, // 9_사진_2.png
      { photo: G(9, ''), caption: '' }, // 9_사진_3.png
      { photo: G(9, ''), caption: '' }, // 9_사진_4.png
    ],
  },
  10: {
    ...emptyGrade(),
    leaders: {
      photo: L(10, ''), // 학년 리더 단체 사진. 예) L(10, '단체.png')
      people: [
        { name: '김은수', nick: '', photo: L(10, ''), text: '' },
        { name: '데이사라', nick: '', photo: L(10, ''), text: '' },
        { name: '이건희', nick: '', photo: L(10, ''), text: '' },
        { name: '정다혜', nick: '', photo: L(10, ''), text: '' },
        { name: '최고은', nick: '', photo: L(10, ''), text: '' },
        { name: '한승수', nick: '', photo: L(10, ''), text: '' },
      ],
    },
    photos: [
      { photo: G(10, '스크린샷 2026-11-29 212448.png'), caption: '예시 사진' }, // 예시. 나중에 '1'로 바꾸기
      { photo: G(10, ''), caption: '' }, // 10_사진_2.png
      { photo: G(10, ''), caption: '' }, // 10_사진_3.png
      { photo: G(10, ''), caption: '' }, // 10_사진_4.png
    ],
  },
  11: {
    ...emptyGrade(),
    noLeaders: true, // 11학년 페이지에는 학년 리더 칸을 안 보여 준다. 다시 보이게 하려면 이 줄을 지운다
    leaders: {
      photo: L(11, ''), // 학년 리더 단체 사진. 예) L(11, '단체.png')
      people: [],
    },
    photos: [
      { photo: G(11, ''), caption: '' }, // 11_사진_1.png (숫자 1만 적어도 된다)
      { photo: G(11, ''), caption: '' }, // 11_사진_2.png
      { photo: G(11, ''), caption: '' }, // 11_사진_3.png
      { photo: G(11, ''), caption: '' }, // 11_사진_4.png
    ],
  },
  12: {
    ...emptyGrade(),
    noLeaders: true, // 12학년 페이지에는 학년 리더 칸을 안 보여 준다. 다시 보이게 하려면 이 줄을 지운다
    leaders: {
      photo: L(12, ''), // 학년 리더 단체 사진. 예) L(12, '단체.png')
      people: [],
    },
    photos: [
      { photo: G(12, ''), caption: '' }, // 12_사진_1.png (숫자 1만 적어도 된다)
      { photo: G(12, ''), caption: '' }, // 12_사진_2.png
      { photo: G(12, ''), caption: '' }, // 12_사진_3.png
      { photo: G(12, ''), caption: '' }, // 12_사진_4.png
    ],
  },
};

// 매일 사진 (daily.html)은 학생들이 학교 구글 계정으로 로그인해서 직접 올린다 (패들렛처럼).
// 누가 언제 무엇을 올렸는지는 개발자 화면(dev.html) '매일 사진' 탭에서 보고 지울 수 있다.

// 내용을 채울 때는 이렇게 쓰면 된다:
// 7: {
//   ...emptyGrade(),
//   theme: '우주 정거장',
//   story: '7학년이 ...',
//   cover: G(7, '대표.png'),
//   reps: [
//     { name: '홍길동', role: '대표 기도', photo: G(7, '홍길동.png'), text: '각오...' },
//     { name: '김철수', role: '', photo: '', text: '' },
//   ],
//   leaders: {
//     photo: L(7, '단체.png'),
//     people: [
//       { name: '구하영', nick: '하영쌤', photo: L(7, '구하영.png'), text: '...' },
//     ],
//   },
//   photos: [
//     { photo: G(7, '1'), caption: '첫 연습' },
//   ],
// },
