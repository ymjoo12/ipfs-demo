# IPFS와 스마트 컨트랙트 아키텍처 조사

> 작성일: 2026-03-23

---

## 1. IPFS 핵심 개념

### Content Addressing (콘텐츠 주소 지정)

HTTP는 **위치 기반 주소** (서버 URL)를 사용하지만, IPFS는 **콘텐츠 자체의 암호화 해시**로 데이터를 식별한다.
서버가 사라지거나 파일이 이동되어도, 동일한 콘텐츠는 동일한 주소를 가진다.

### CID (Content Identifier)

| 항목 | CIDv0 | CIDv1 (권장) |
|---|---|---|
| 형식 | `Qm...` (base58) | `bafy...` (base32) |
| 예시 | `QmTNgv3jx2HHfBjQ...` | `bafybeia4cidxtg7b4l6...` |

CIDv1 구조: **Multicodec** (콘텐츠 포맷) + **Multihash** (해시 알고리즘 + 해시값) + **Multibase** (인코딩 방식)

> 동일 파일이라도 청크 크기, DAG 레이아웃, 코덱 설정이 다르면 다른 CID가 생성될 수 있다.

### Merkle DAG

파일을 청크(블록)로 분할 → 각 블록이 고유 CID 보유 → 상위 노드가 하위 노드의 CID를 포함하는 **상향식** 구조.
**IPLD (InterPlanetary Linked Data)** 로 표현되며, 파일/디렉토리는 **UnixFS** 레이어를 사용한다.

### Pinning (핀닝)

IPFS 네트워크 자체는 데이터 영속성을 **보장하지 않는다.** 아무도 핀닝하지 않으면 가비지 컬렉션으로 데이터가 사라진다.

- **Pin by CID**: 핀닝 서비스가 네트워크에서 CID를 찾아 보관
- **Pin data**: 데이터를 직접 업로드하면서 핀닝 (가장 일반적)

**출처:** [IPFS Docs - Content Identifiers](https://docs.ipfs.tech/concepts/content-addressing/), [IPFS Docs - Lifecycle of Data](https://docs.ipfs.tech/concepts/lifecycle/)

---

## 2. 스마트 컨트랙트에서 IPFS를 쓰는 이유

### 온체인 스토리지 비용 문제

Ethereum에서 1KB 저장 시 약 **640,000 gas** 소모 (`SSTORE` opcode: 256-bit word당 20,000 gas).
이미지/동영상/대용량 메타데이터를 온체인에 직접 저장하는 것은 경제적으로 불가능하다.

### IPFS의 이점

| 이점 | 설명 |
|---|---|
| **비용 절감** | 온체인에는 32바이트 CID만 저장 |
| **무결성 보장** | CID = 콘텐츠 해시이므로, CID가 유효하면 콘텐츠 동일성이 증명됨 |
| **변조 불가** | 콘텐츠 변경 시 CID도 변경되어 원본 참조가 깨짐 |
| **검열 저항** | 분산 노드에 콘텐츠 복제 |

### URL vs CID 참조 비교

```
// 위험: URL 참조 - 서버가 내용을 변경할 수 있음
tokenURI => "https://myserver.com/nft/1.json"

// 안전: IPFS CID 참조 - 내용이 바뀌면 CID도 바뀜
tokenURI => "ipfs://bafybeia4.../1.json"
```

---

## 3. 주요 아키텍처 패턴

### 3-1. NFT 메타데이터 스토리지

가장 보편적인 패턴. 이미지와 메타데이터를 IPFS에 저장하고, 스마트 컨트랙트에는 CID만 기록한다.

```
[이미지 파일] --IPFS 업로드--> image CID
                                  |
                         메타데이터 JSON 작성
                                  |
                          { "name": "NFT #1",
                            "image": "ipfs://<image CID>" }
                                  |
                         --IPFS 업로드--> metadata CID
                                  |
                         스마트 컨트랙트에 CID 저장
```

**Solidity 구현:**

```solidity
// 방식 1: Base URI + Token ID (컬렉션용)
string public baseURI = "ipfs://bafybeia4.../";

function tokenURI(uint256 tokenId) public view override returns (string memory) {
    return string(abi.encodePacked(baseURI, Strings.toString(tokenId), ".json"));
}

// 방식 2: 개별 토큰별 URI (ERC721URIStorage)
function mintNFT(address recipient, string memory ipfsURI) public returns (uint256) {
    uint256 newItemId = _tokenIds.current();
    _safeMint(recipient, newItemId);
    _setTokenURI(newItemId, ipfsURI);  // "ipfs://bafy.../metadata.json"
    _tokenIds.increment();
    return newItemId;
}
```

**출처:** [OpenSea Metadata Standards](https://docs.opensea.io/docs/metadata-standards), [IPFS Best Practices for NFT Data](https://docs.ipfs.tech/how-to/best-practices-for-nft-data/)

### 3-2. DApp 프론트엔드 IPFS 호스팅

**Uniswap 사례:**
- GitHub Actions로 자동 빌드 후 IPFS 배포
- Pinata + Crust Network으로 멀티 핀닝
- ENS (`uniswap.eth`)의 contenthash를 최신 CID로 업데이트
- `app.uniswap.org`는 IPFS 게이트웨이 별칭

```
빌드(build/) --Pinata 업로드--> IPFS CID
                                   |
                          ENS contenthash 업데이트
                                   |
                 uniswap.eth => ipfs://bafybeia4...
```

**출처:** [Uniswap Blog: IPFS Interface](https://uniswap.org/blog/ipfs-uniswap-interface), [IPFS Blog: State of Dapps (2024)](https://blog.ipfs.tech/dapps-ipfs/)

### 3-3. 오프체인 데이터 + 온체인 해시 참조

NFT 외 일반 데이터(사용자 정보, 문서 등)를 IPFS에 저장하고 컨트랙트에 CID만 기록하는 범용 패턴.

```solidity
contract IpfsStorage {
    mapping(address => string) public userDataCID;

    event DataUpdated(address indexed user, string cid);

    function setData(string memory cid) external {
        userDataCID[msg.sender] = cid;
        emit DataUpdated(msg.sender, cid);
    }
}
```

> 스마트 컨트랙트는 IPFS와 직접 통신할 수 없다. DApp이나 오프체인 스크립트가 IPFS와 상호작용 후 CID를 컨트랙트에 저장해야 한다.

**출처:** [Chainlink: Fetch IPFS Data in Smart Contracts](https://blog.chain.link/fetch-ipfs-api-data-token-distribution/)

---

## 4. 핀닝 서비스 비교 (2025 기준)

| 서비스 | 요금 모델 | 특징 | 적합 용도 |
|---|---|---|---|
| **Pinata** | 구독 ($0.02/GB/월) | 최대 IPFS 공급자, 전용 게이트웨이 | NFT 플랫폼, 대규모 미디어 |
| **Infura** | API 사용량 기반 | Ethereum 인프라 통합 | Infura 기존 사용자 |
| **web3.storage** | 엔터프라이즈 | 무료 티어 종료 | 대규모 프로젝트 |
| **NFT.Storage** | 일회성 + 적립금 | IPFS + Filecoin 이중 저장 | 장기 NFT 영속성 |
| **Filebase** | $5.99/월 (250GB) | S3 호환 API | S3 워크플로 |

> **주의:** 대역폭 비용이 숨은 지뢰. 50MB 파일 × 10,000 요청 = 500GB egress → $45+ 추가 비용 가능.

**권장 전략:** Pinata(빠른 읽기) + NFT.Storage(장기 보관) 이중 핀닝

**출처:** [Pinata Docs](https://docs.pinata.cloud/)

---

## 5. 통합 도구

### Helia (ipfs-http-client 후계자, 권장)

```typescript
import { createHelia } from 'helia'
import { json } from '@helia/json'

const helia = await createHelia()
const j = json(helia)
const cid = await j.add({
  name: "My NFT",
  image: "ipfs://bafkreifbz..."
})
```

**출처:** [Helia - GitHub](https://github.com/ipfs/helia)

### Pinata SDK

```javascript
const pinata = require('@pinata/sdk')({ pinataJWTKey: process.env.PINATA_JWT });

const imageResult = await pinata.pinFileToIPFS(fs.createReadStream('./image.png'));
const metadata = { name: "NFT #1", image: `ipfs://${imageResult.IpfsHash}` };
const metaResult = await pinata.pinJSONToIPFS(metadata);
// tokenURI = `ipfs://${metaResult.IpfsHash}`
```

### IPFS 게이트웨이

```
# 패스 방식
https://ipfs.io/ipfs/<CID>/path/to/file

# 서브도메인 방식 (권장)
https://<CID>.ipfs.dweb.link/path/to/file

# 전용 게이트웨이 (Pinata)
https://<your-gateway>.mypinata.cloud/ipfs/<CID>
```

> **Cloudflare IPFS 게이트웨이는 2024년 8월 종료됨.** 하드코딩한 프로젝트는 마이그레이션 필요.

**출처:** [IPFS Docs - Public Utilities](https://docs.ipfs.tech/concepts/public-utilities/), [Cloudflare Blog: IPFS Gateway Transition](https://blog.cloudflare.com/cloudflares-public-ipfs-gateways-and-supporting-interplanetary-shipyard/)

---

## 6. 대안 비교

| 특성 | IPFS | Filecoin | Arweave | Swarm |
|---|---|---|---|---|
| **핵심 모델** | 분산 파일 프로토콜 | IPFS + 경제 인센티브 | 영구 저장 (blockweave) | Ethereum 네이티브 분산 저장 |
| **영속성** | 핀닝 필요 (보장 없음) | 스토리지 딜 기간 | 영구 (일회성 납부) | BZZ 토큰 임대 |
| **인센티브** | 없음 (외부 핀닝 필요) | FIL 토큰 | AR 토큰 | BZZ 토큰 |
| **비용** | 무료 + 핀닝 비용 | 지속적 갱신 | 일회성 선불 | 임대료 |
| **적합 용도** | DApp 자산, 일반 데이터 | 대용량 엔터프라이즈 | 영구 아카이브 | Ethereum 네이티브 DApp |

**출처:** [Ethereum.org - Decentralized Storage](https://ethereum.org/developers/docs/storage/), [IPFS Comparisons](https://docs.ipfs.tech/concepts/comparisons/)

---

## 7. 한계와 주의사항

### 영속성 미보장

IPFS 자체는 데이터 영속성을 보장하지 않는다. 핀닝 서비스 폐업/결제 중단 시 데이터 유실 가능.

- **2025년 4월:** CloneX NFT (Nike/RTFKT) - Cloudflare ToS 위반으로 미디어 접근 차단
- **web3.storage 무료 티어 종료** - 다수 프로젝트 데이터 접근 불가 위기

### 게이트웨이 중앙화 역설

IPFS는 탈중앙화를 표방하나, 실제 콘텐츠 전달은 소수 게이트웨이에 집중.
2025년 Post-Gateway 방향으로 Service Worker 기반 로컬 검증(**Verified Fetch**)이 대안으로 부상.

**출처:** [IP Shipyard: Post-Gateway World (2025)](https://ipshipyard.com/blog/2025-a-post-gateway-world/)

### 보안

- IPFS 게이트웨이를 통한 피싱 공격 사례 존재
- IPFS는 공개 네트워크 → 민감 데이터는 **업로드 전 반드시 암호화**
- 스마트 컨트랙트는 IPFS와 직접 통신 불가 → 오프체인 중계 필요

---

## 8. 실제 사례

| 프로젝트 | 저장 방식 | 비고 |
|---|---|---|
| **Uniswap** | IPFS (프론트엔드) | Pinata + Crust, ENS 연결, 일일 자동 배포 |
| **Bored Ape Yacht Club** | IPFS (메타데이터 + 이미지) | base URI 오너 변경 가능 (완전 탈중앙화 아님) |
| **Autoglyphs** | 완전 온체인 (SVG) | 가장 탈중앙화된 형태 |
| **1111 by Kevin Abosch** | Arweave | 영구 저장 선택 |

---

## 9. 아키텍처 결정 가이드

### NFT 프로젝트

1. 이미지/미디어 → Pinata로 IPFS 업로드
2. 메타데이터 JSON (image 필드에 `ipfs://<CID>`) → IPFS 업로드
3. 스마트 컨트랙트 `tokenURI` → `ipfs://<metadata CID>` 반환
4. 장기 보관 → NFT.Storage로 Filecoin 백업 추가
5. **게이트웨이 URL을 컨트랙트에 하드코딩 금지** (`ipfs://` URI만 사용)

### DApp 프론트엔드

1. 빌드 결과물 → Pinata 또는 Fleek으로 IPFS 배포
2. ENS contenthash를 IPFS CID로 업데이트
3. Verified Fetch로 무결성 검증 구현 고려

### 일반 오프체인 데이터

1. 데이터 → IPFS 업로드 후 CID 획득
2. 컨트랙트 매핑에 `address => CID` 저장
3. 민감 데이터는 업로드 전 암호화 필수
4. 핀닝 갱신 관리 계획 수립

---

## 참고 자료

### 공식 문서
- [IPFS Docs - Content Identifiers](https://docs.ipfs.tech/concepts/content-addressing/)
- [IPFS Docs - Lifecycle of Data](https://docs.ipfs.tech/concepts/lifecycle/)
- [IPFS Docs - Best Practices for NFT Data](https://docs.ipfs.tech/how-to/best-practices-for-nft-data/)
- [IPFS Docs - Public Utilities](https://docs.ipfs.tech/concepts/public-utilities/)
- [IPFS Comparisons](https://docs.ipfs.tech/concepts/comparisons/)
- [Ethereum.org - Decentralized Storage](https://ethereum.org/developers/docs/storage/)
- [OpenSea Metadata Standards](https://docs.opensea.io/docs/metadata-standards)
- [Pinata Docs](https://docs.pinata.cloud/)
- [Helia - GitHub](https://github.com/ipfs/helia)

### 아키텍처 참고
- [Uniswap Blog: IPFS Interface](https://uniswap.org/blog/ipfs-uniswap-interface)
- [IPFS Blog: State of Dapps (2024)](https://blog.ipfs.tech/dapps-ipfs/)
- [IP Shipyard: Post-Gateway World (2025)](https://ipshipyard.com/blog/2025-a-post-gateway-world/)
- [IPCM - Pinata Blog](https://pinata.cloud/blog/ipcm-solving-dynamic-ipfs-content-with-blockchain-smart-contracts/)
- [Chainlink: Fetch IPFS Data in Smart Contracts](https://blog.chain.link/fetch-ipfs-api-data-token-distribution/)

### 비교 및 심화
- [Cloudflare Blog: IPFS Gateway Transition (2024)](https://blog.cloudflare.com/cloudflares-public-ipfs-gateways-and-supporting-interplanetary-shipyard/)
- [OpenSea: Decentralizing NFT Metadata](https://opensea.io/blog/articles/decentralizing-nft-metadata-on-opensea)
- [Fleek: ENS + IPFS Guide](https://blog.fleek.co/posts/guide-ens-domains-ipfs-ethereum-name-service/)
- [EIP-1062: IPFS Hash into ENS Resolver](https://eips.ethereum.org/EIPS/eip-1062)
