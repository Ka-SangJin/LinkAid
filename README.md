# LinkAid v2.0

불안정한 네트워크 환경에서 데이터 전송의 안정성과
효율성을 개선하기 위해 개발한 통신 시스템입니다.

## 개발 배경

네트워크 장애나 통신 혼잡이 발생하면 데이터 전송이
지연되거나 실패할 수 있습니다.

LinkAid는 재난 통신 상황을 적용 사례로 하여 데이터 손실을
최소화하고, 제한적인 통신 환경에서도 효율적으로 데이터를
전송하는 방법을 구현하고 검증하기 위해 개발한 프로젝트입니다.

## 주요 기능

- 실시간 네트워크 상태 및 서버 응답시간 측정
- IndexedDB 기반 오프라인 데이터 저장
- 네트워크 복구 시 자동 재전송
- 지수 백오프 기반 재시도
- 우선순위 큐 기반 전송 순서 관리
- 네트워크 상태에 따른 적응형 데이터 전송
- UUID 기반 중복 요청 방지
- 실시간 네트워크 성능 그래프
- GPS 위치 정보 및 지도 시각화
- AI 기반 테스트 요청 분석
- 관리자 인증 및 요청 관리
- PWA 오프라인 지원

## 핵심 네트워크 기술

| 기술 | 적용 목적 |
|---|---|
| Network Monitoring | 네트워크 연결 품질 측정 |
| Store-and-Forward | 통신 장애 시 데이터 저장 및 복구 후 전달 |
| Exponential Backoff | 반복적인 전송 요청으로 인한 부하 완화 |
| Priority Queue | 우선순위에 따른 데이터 전송 |
| Adaptive Transmission | 네트워크 상태에 따른 전송 방식 변경 |
| Duplicate Prevention | 재전송 과정에서 중복 데이터 방지 |

## 시스템 구조

```text
User Request
     ↓
IndexedDB
     ↓
Priority Queue
     ↓
Adaptive Transmission
     ↓
Express API
     ↓
Supabase Database
     ↓
Admin Dashboard
```

## 네트워크 성능 비교 실험

동일한 테스트 메시지를 일반 모드와 절약 모드에서
각각 5회 전송하여 성능을 비교했습니다.

| 측정 항목 | 일반 모드 | 절약 모드 |
|---|---:|---:|
| 요청 본문 크기 | 151 Bytes | 124 Bytes |
| 평균 응답시간 | 7 ms | 4 ms |
| 요청 성공률 | 100% | 100% |

절약 모드에서는 JSON 객체를 배열 형태로 변환하여
요청 본문의 크기를 약 17.9% 감소시켰습니다.

해당 결과는 로컬 환경에서 진행한 예비 실험이며,
실제 네트워크 환경에 따라 결과가 달라질 수 있습니다.
HTTP 헤더 등의 추가 통신 비용은 포함하지 않았습니다.

## 활용 가능성

- 불안정한 네트워크 환경에서의 데이터 전달
- 통신 장애 발생 시 데이터 보존 및 복구
- 제한된 대역폭 환경에서의 데이터 전송 최적화
- 오프라인 지원 웹서비스
- 네트워크 장애 대응 및 통신 기술 연구

## 기술 스택

| 구분 | 기술 |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express |
| Database | Supabase, PostgreSQL |
| Authentication | Supabase Auth |
| AI | Groq API |
| Local Storage | IndexedDB |
| Offline | PWA, Service Worker |
| Map | Leaflet, OpenStreetMap |

## 실행 방법

패키지 설치

```bash
npm install
```

`server/schema.sql`을 참고하여 Supabase 데이터베이스를 구성하고,
관리자 계정을 생성합니다.

`server/.env.example`을 참고하여 환경변수를 설정합니다.

백엔드 실행

```bash
node --env-file=server/.env --watch server/index.mjs
```

프론트엔드 실행

```bash
npm run dev
```

## 프로젝트 한계

인터넷이 완전히 단절된 경우 데이터를 즉시 전달할 수
없으며, 네트워크가 복구될 때까지 로컬에 저장합니다.

본 프로젝트는 네트워크 통신 기술 검증을 위한
실험용 프로토타입으로, 실제 구조기관과 연결되지 않습니다.
실제 긴급 신고를 대신할 수 없습니다.