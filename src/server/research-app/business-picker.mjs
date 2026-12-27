// Aliases affect ranking only. The returned value always comes from the NTS list.
const classes=[
  ['숙박 및 음식점업','음식 음식점업 숙박업',[
    ['제과점','빵집 제과 베이커리 디저트 케이크'],['한식 일반','일반음식점 백반 국밥 식당 밥집'],['김밥','분식 떡볶이 토스트'],['중식','중국집 짬뽕 짜장면'],['일식','돈가스 라멘 초밥 덮밥'],['서양식','양식 경양식 브런치 파스타 스테이크'],['기관 구내','급식 위탁급식 함바집'],['치킨','통닭 닭강정'],['피자','버거 샌드위치 패스트푸드'],['커피','카페 다방 커피숍 테이크아웃'],['비알코올','휴게음식점 주스 스무디 찻집'],['한식 면','국수 냉면 우동 라면 칼국수'],['한식 육류','삼겹살 갈비 식육식당 고깃집'],['출장 음식','뷔페 케이터링 도시락배달'],['기타 주점','술집 포차 이자카야'],['생맥주','호프 맥주집'],['호텔','관광숙박 호텔조식 리조트']]],
  ['제조업','제조',[
    ['빵류','제빵 빵공장 제빵공장'],['과자류','쿠키 과자공장'],['떡류','떡집 방앗간 떡공장'],['도시락','단체도시락 도시락공장'],['기타 식사용','밀키트 반찬공장 간편식 hmr'],['그 외 기타 식료품','알가공 계란가공 액란 구운란 훈제란 지단'],['면류','제면 생면 냉면공장'],['천연 및 혼합','마요네즈 드레싱 소스공장']]],
  ['도매 및 소매업','도소매 소매 도매',[
    ['조리 반찬','반찬가게 즉석반찬'],['빵류','마카롱 디저트샵 빵판매'],['식료품 소매','식료품점 정육점 농축산물'],['슈퍼마켓','동네마트 식자재마트'],['기타 음','편의점 미니슈퍼'],['알류','계란도매 계란유통 축산물도매 난좌 도매상'],['기타 식료품 도매','식자재도매 식자재납품 종합유통'],['전자상거래 소매','스마트스토어 쇼핑몰 쿠팡 온라인몰 통신판매']]],
  ['보건업 및 사회복지 서비스업','보건업 사회복지 서비스',[['종합병원','병원급식 환자식'],['요양병원','요양병원급식'],['보육시설','놀이방 어린이집 유아원'],['노인','요양원 주간보호센터 실버타운']]],
  ['교육서비스업','교육 교육서비스',[['초등학교','학교급식 급식실'],['유아','유치원급식'],['대학교','대학구내식당 학식']]],
  ['사업시설','서비스 임대업',[['기타 사업','사업지원']]],
  ['부동산업','임대업',[['비주거용','공유주방 배달공유주방 푸드코트']]],
  ['예술','오락 문화 서비스',[['골프장','클럽하우스 골프장식당'],['그 외 기타 오락','키즈카페 실내놀이터'],['컴퓨터 게임','pc방 피시방 인터넷컴퓨터게임']]],
  ['농업','농업 축산업',[['양계','채란 양계장 산란계 계란농장'],['기타 축산','축산']]]
];
const norm=s=>s.toLowerCase().replace(/\s+/g,'');
export function industrySearch(rows){
  const rules=classes.map(([sector,keys,items])=>{
    const pool=rows.filter(r=>norm(r[1]).startsWith(norm(sector)));
    return {sector:pool[0]?.[1],keys,items:items.map(([name,aliases])=>[pool.find(r=>norm(r[2]).includes(norm(name)))?.[2],aliases]).filter(([v])=>v)};
  });
  return (input,list,defaults)=>{
    const q=norm(input.value),value=input.closest('.business-fields')?.querySelector('[name=business-sector]')?.value;
    const sector=input.name==='business-sector';
    const candidates=[],matches=keys=>keys.split(' ').some(k=>k.includes(q));
    for(const rule of rules){
      if(!rule.sector)continue;
      const related=!!value&&(norm(rule.sector)===norm(value)||rule.keys.split(' ').includes(norm(value)));
      if(sector&&q&&matches(rule.keys))candidates.push(rule.sector);
      for(const [name,aliases] of rule.items){
        if((q&&(matches(aliases)||norm(name).includes(q)))||(!q&&!sector&&related))candidates.push(sector?rule.sector:name);
      }
    }
    if(!candidates.length)return defaults;
    return [...new Set([...candidates,...defaults])].filter(name=>list.includes(name)).slice(0,6);
  };
}
