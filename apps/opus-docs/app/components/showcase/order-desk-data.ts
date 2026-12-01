export type OrderStatus = "waiting" | "shipped" | "delivered" | "held";

export interface SampleOrder {
  id: string;
  customer: string;
  destination: string;
  product: string;
  date: string;
  quantity: number;
  unitPrice: number;
  status: OrderStatus;
  note: string;
}

export const sampleOrders: readonly SampleOrder[] = [
  { id: "OR-1126", customer: "모노 스튜디오", destination: "서울 마포구", product: "A5 리소 노트", date: "11. 26.", quantity: 12, unitPrice: 8500, status: "waiting", note: "낱개 포장 없이 한 상자에 담아 주세요." },
  { id: "OR-1125", customer: "정원 서점", destination: "경기 고양시", product: "책갈피 5종 세트", date: "11. 26.", quantity: 20, unitPrice: 6000, status: "held", note: "수령지 변경 요청이 접수되어 배송을 보류했습니다." },
  { id: "OR-1124", customer: "오후 작업실", destination: "서울 성동구", product: "데스크 캘린더", date: "11. 26.", quantity: 8, unitPrice: 14500, status: "waiting", note: "거래명세서를 상자 안에 넣어 주세요." },
  { id: "OR-1123", customer: "어반 그로브", destination: "부산 수영구", product: "코튼 파우치", date: "11. 25.", quantity: 15, unitPrice: 12000, status: "shipped", note: "11월 26일 오전에 집화했습니다." },
  { id: "OR-1122", customer: "작은 계절", destination: "제주 제주시", product: "일러스트 엽서 세트", date: "11. 25.", quantity: 16, unitPrice: 7200, status: "waiting", note: "엽서 모서리에 완충재를 덧대 주세요." },
  { id: "OR-1121", customer: "페이지룸", destination: "서울 종로구", product: "A5 리소 노트", date: "11. 25.", quantity: 10, unitPrice: 8500, status: "delivered", note: "매장 담당자가 수령했습니다." },
  { id: "OR-1120", customer: "겨울 정류장", destination: "대전 유성구", product: "패브릭 북커버", date: "11. 24.", quantity: 6, unitPrice: 18000, status: "shipped", note: "운송장으로 배송 진행 상태를 확인할 수 있습니다." },
  { id: "OR-1119", customer: "브라이트 랩", destination: "인천 연수구", product: "데스크 캘린더", date: "11. 24.", quantity: 10, unitPrice: 14500, status: "delivered", note: "회계 담당자에게 거래명세서 사본을 전달했습니다." },
  { id: "OR-1118", customer: "무해 문방구", destination: "서울 동작구", product: "스티커팩 4종", date: "11. 24.", quantity: 30, unitPrice: 4200, status: "waiting", note: "품목별로 수량을 나눠 담아 주세요." },
  { id: "OR-1117", customer: "소요 상점", destination: "경기 수원시", product: "코튼 파우치", date: "11. 23.", quantity: 9, unitPrice: 12000, status: "delivered", note: "11월 25일에 배송을 완료했습니다." },
  { id: "OR-1116", customer: "한결 공방", destination: "대구 중구", product: "크라프트 선물 상자", date: "11. 23.", quantity: 15, unitPrice: 3900, status: "delivered", note: "제작실 입구에서 수령했습니다." },
  { id: "OR-1115", customer: "녹음 상회", destination: "광주 동구", product: "책갈피 5종 세트", date: "11. 23.", quantity: 18, unitPrice: 6000, status: "shipped", note: "주문 두 건을 한 상자로 합쳐 발송했습니다." },
];
