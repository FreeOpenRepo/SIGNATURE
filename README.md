# 09_ESIGN_ENGINE: Cryptographic E-Signature & Audit Trail

ระบบลงลายมือชื่ออิเล็กทรอนิกส์ (Digital & Electronic Signature) มาตรฐานความปลอดภัยสูง พร้อมกระบวนการเรียงลำดับผู้ลงนาม (Signing Workflow), การประทับตราพิกัดบน PDF (PDFsharp), การเชื่อมโยงแฮชตรวจจับการแก้ไข (SHA-256 Hash Chain), และการจัดเก็บแบบ WORM Object Lock

---

## 🔄 ภาพรวม Workflow การทำงาน (Business & Technical Workflow)

```mermaid
flowchart TD
    Owner["Envelope Owner (ผู้สร้างเอกสาร)<br/>อัปโหลด PDF และกำหนดจุดเซ็น X, Y"] -->|"1. Send Envelope (DRAFT to IN_PROGRESS)"| MailStep["ส่ง Magic Link ให้ผู้ลงนามคนที่ 1<br/>Mail.SendMagicLink"]
    
    MailStep --> Signer1["Signer Recipient 1 (ผู้ลงนามคนที่ 1)<br/>วาดลายเซ็นผ่าน Canvas"]
    Signer1 -->|"2. Sign Step (IN_PROGRESS to IN_PROGRESS)"| Stamp1["ประทับลายเซ็นลงพิกัด PDF (PDFsharp)<br/>เชื่อมโยง HashChain.Append (SHA-256)"]
    Stamp1 --> NextRouter["Router.NextSigner ส่งต่อให้ผู้ลงนามคนถัดไป"]
    
    NextRouter --> SignerLast["Final Signer (ผู้ลงนามคนสุดท้าย)<br/>ลงลายมือชื่อเรียบร้อย"]
    SignerLast -->|"3. Finalize Envelope (IN_PROGRESS to COMPLETED)"| FinalizeSeal["ดำเนินการปิดผนึกเอกสารถาวร"]
    
    FinalizeSeal --> AuditPage["สร้างหน้า Audit Trail Certificate สรุปประวัติ เวลา พิกัด IP"]
    FinalizeSeal --> PdfLock["ล็อกเอกสาร SealedDocumentBecomesImmutable"]
    FinalizeSeal --> WormStorage["บันทึกลง S3 WORM Object Lock ห้ามลบห้ามแก้"]
```

### รายละเอียดขั้นตอนการเปลี่ยนสถานะ (State Transitions):
1. **`DRAFT ➔ IN_PROGRESS` (Trigger: `SEND_ENVELOPE`)**: ผู้สร้างส่งชุดเอกสาร ระบบสร้าง Unique Token และส่ง Magic Link เชิญผู้ลงนามคนแรก
2. **`IN_PROGRESS ➔ IN_PROGRESS` (Trigger: `SIGN_STEP`)**: ผู้ลงนามแต่ละคนวาดลายเซ็นหรือพิมพ์ชื่อ ระบบนำภาพลายเซ็นไปประทับลงในพิกัด PDF ที่ระบุ พร้อมคำนวณแฮชต่อท้ายเชน (Hash Chain)
3. **`IN_PROGRESS ➔ COMPLETED` (Trigger: `FINAL_SIGN`)**: เมื่อเซ็นครบทุกคน ระบบจะเพิ่มหน้าใบรับรองการตรวจสอบ (Audit Certificate) แนบท้าย และล็อกเอกสารไม่ให้แก้ไขได้อีก

---

## 🗄️ Database Design & Entity Relationships (PostgreSQL 18)

### 1. Entity-Relationship Diagram (ER Diagram)

```mermaid
erDiagram
    Envelopes ||--o{ SignerSteps : "has sequential signers"
    Envelopes ||--o{ AuditLogEntries : "tracks tamper-proof hash chain"

    Envelopes {
        int Id PK
        string EnvelopeCode UK
        string Title
        string Description
        string Status
        string OriginalDocumentBase64
        string CompletedDocumentBase64
        string CurrentDocumentHash
        boolean IsWormLocked
        timestamp CreatedAt
        timestamp CompletedAt
    }

    SignerSteps {
        int Id PK
        int EnvelopeId FK
        string SignerEmail
        string SignerName
        string Role
        int StepOrder
        string Status
        string SignatureImageBase64
        timestamp SignedAt
        string SignerIpAddress
    }

    AuditLogEntries {
        int Id PK
        int EnvelopeId FK
        int SequenceNumber
        string Action
        string ActorEmail
        timestamp Timestamp
        string PreviousHash
        string EntryHash
        string Details
    }
```

### 2. รายละเอียดตารางและความสัมพันธ์ (Schema & Relationships)
- **`Envelopes` (ซองเอกสารดิจิทัล)**:
  - จัดเก็บรหัสเอกสาร (`EnvelopeCode`), ไฟล์ PDF ต้นฉบับและฉบับสมบูรณ์ในรูป Base64, แฮชปัจจุบันของไฟล์ (`CurrentDocumentHash`), และแฟล็ก `IsWormLocked`
  - ตารางนี้ทำงานร่วมกับ Invariant `SealedDocumentBecomesImmutable`
- **`SignerSteps` (ขั้นตอนและลำดับผู้ลงนาม)**:
  - Foreign Key: `EnvelopeId` ➔ `Envelopes(Id)`
  - เก็บอีเมลผู้ลงนาม, บทบาท (LegalReviewer, Signer, Approver), ลำดับการเซ็น (`StepOrder`), ภาพลายเซ็น, เวลาที่เซ็น และ IP Address
- **`AuditLogEntries` (ตารางสายโซ่แฮชตรวจสอบย้อนหลัง - Hash Chain)**:
  - Foreign Key: `EnvelopeId` ➔ `Envelopes(Id)`
  - บันทึกลำดับเหตุการณ์ (`SequenceNumber`), แฮชก่อนหน้า (`PreviousHash`), และแฮชของแถวปัจจุบัน (`EntryHash` คำนวณจาก `SHA256(Seq + Action + Actor + PrevHash + Timestamp)`)
  - ตารางนี้บังคับ Invariant `HashChainIntegritySHA256` เพื่อตรวจจับการปลอมแปลงฐานข้อมูล 100%

---

## 🛡️ กฎเหล็กของระบบ (Domain Invariants)

1. **`HashChainIntegritySHA256` (ความสมบูรณ์ของสายโซ่แฮช SHA-256)**:
   - ทุกครั้งที่มีการเปิดอ่าน เซ็น หรือปฏิเสธ ระบบจะสร้าง Cryptographic Hash ที่ผูกโยงกับ Hash ก่อนหน้า หากมีใครแก้ไขฐานข้อมูล สายโซ่จะขาดทันทีและตรวจจับได้
2. **`SealedDocumentBecomesImmutable` (เอกสารที่ผนึกแล้วห้ามแก้ไขเด็ดขาด)**:
   - เมื่อเอกสารถูกเซ็นครบและเข้าสู่สถานะ `COMPLETED` ไฟล์ PDF จะถูกปิดผนึกดิจิทัลและเก็บเข้าสู่ระบบจัดเก็บแบบ WORM (Write Once, Read Many) ไม่สามารถถูกแก้ไขหรือลบได้ก่อนหมดอายุการจัดเก็บตามกฎหมาย

---

## 💻 Tech Stack & เหตุผลในการเลือกใช้

| ส่วนประกอบ | เทคโนโลยีที่เลือก | เหตุผลที่เลือก | ข้อดีหลัก (Advantages) |
|---|---|---|---|
| **Database** | **PostgreSQL 18** | มาตรฐาน RDBMS ระดับองค์กร จัดเก็บ Hash Chain แบบ Append-Only | มี Auto-Init Script (`db/init.sql`) พร้อมชุดเอกสารตัวอย่าง |
| **Frontend Viewer** | **Next.js 16 + pdfjs-dist** | เรนเดอร์ไฟล์ PDF ความละเอียดสูงบน Canvas ในเบราว์เซอร์โดยตรง | ไม่ต้องพึ่งพา PDF Plugin ของเบราว์เซอร์ แสดงผลได้เหมือนกันทุกอุปกรณ์ |
| **Signature Canvas**| **signature_pad + @use-gesture**| จับลายเส้นการเซ็นด้วยปากกา Stylus หรือนิ้วมือได้อย่างลื่นไหลและเป็นธรรมชาติ | ได้ภาพลายเซ็น Vector SVG/PNG โปร่งใสที่สวยงามและคมชัด |
| **PDF Stamping** | **PDFsharp (.NET)** | ไลบรารีจัดการโครงสร้าง PDF ในระดับ Binary | ประทับลายเซ็น ข้อความ วันที่ และหน้า Audit Trail ลงบน PDF ได้อย่างแม่นยำ |
| **Cryptography** | **System.Security.Cryptography**| กลไกเข้ารหัสลับและคำนวณ SHA-256 Hash ใน .NET Base Class Library | มาตรฐานความปลอดภัยระดับ FIPS ป้องกันการปลอมแปลงเอกสารได้อย่างสมบูรณ์ |
| **Immutable Storage**| **S3 WORM Object Lock / MinIO** | จัดเก็บไฟล์แบบ Compliance Mode ห้ามลบ ห้ามแก้ | สอดคล้องกับข้อกำหนดทางกฎหมายธุรกรรมทางอิเล็กทรอนิกส์และ พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล |

---

## 🚀 วิธีการรันระบบ (Quick Start)

### ตัวเลือกที่ 1: รันด้วย Docker Compose (แนะนำ)
```bash
docker compose up --build -d
```
> ระบบจะรัน **PostgreSQL 18** (`:5432`), **.NET 10 API** (`:5070`), และ **Next.js 16 Web** (`:3007`) พร้อม Seed ซองเอกสารและ Hash Chain เริ่มต้นทันที

### ตัวเลือกที่ 2: รันแบบแยก Service (Manual)
1. **รัน Backend API**:
   ```powershell
   cd signature-api
   dotnet run
   ```
   > API พร้อมทำงานที่: `http://localhost:5070`
2. **รัน Frontend Web**:
   ```powershell
   cd signature-web
   bun run dev
   ```
   > เข้าใช้งานได้ที่: `http://localhost:3007`
