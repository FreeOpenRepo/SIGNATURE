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

## 🛡️ กฎเหล็กของระบบ (Domain Invariants)

1. **`HashChainIntegritySHA256` (ความสมบูรณ์ของสายโซ่แฮช SHA-256)**:
   - ทุกครั้งที่มีการเปิดอ่าน เซ็น หรือปฏิเสธ ระบบจะสร้าง Cryptographic Hash ที่ผูกโยงกับ Hash ก่อนหน้า หากมีใครแก้ไขฐานข้อมูล สายโซ่จะขาดทันทีและตรวจจับได้
2. **`SealedDocumentBecomesImmutable` (เอกสารที่ผนึกแล้วห้ามแก้ไขเด็ดขาด)**:
   - เมื่อเอกสารถูกเซ็นครบและเข้าสู่สถานะ `COMPLETED` ไฟล์ PDF จะถูกปิดผนึกดิจิทัลและเก็บเข้าสู่ระบบจัดเก็บแบบ WORM (Write Once, Read Many) ไม่สามารถถูกแก้ไขหรือลบได้ก่อนหมดอายุการจัดเก็บตามกฎหมาย

---

## 💻 Tech Stack & เหตุผลในการเลือกใช้

| ส่วนประกอบ | เทคโนโลยีที่เลือก | เหตุผลที่เลือก | ข้อดีหลัก (Advantages) |
|---|---|---|---|
| **Frontend Viewer** | **Next.js 16 + pdfjs-dist** | เรนเดอร์ไฟล์ PDF ความละเอียดสูงบน Canvas ในเบราว์เซอร์โดยตรง | ไม่ต้องพึ่งพา PDF Plugin ของเบราว์เซอร์ แสดงผลได้เหมือนกันทุกอุปกรณ์ |
| **Signature Canvas**| **signature_pad + @use-gesture**| จับลายเส้นการเซ็นด้วยปากกา Stylus หรือนิ้วมือได้อย่างลื่นไหลและเป็นธรรมชาติ | ได้ภาพลายเซ็น Vector SVG/PNG โปร่งใสที่สวยงามและคมชัด |
| **PDF Stamping** | **PDFsharp (.NET)** | ไลบรารีจัดการโครงสร้าง PDF ในระดับ Binary | ประทับลายเซ็น ข้อความ วันที่ และหน้า Audit Trail ลงบน PDF ได้อย่างแม่นยำ |
| **Cryptography** | **System.Security.Cryptography**| กลไกเข้ารหัสลับและคำนวณ SHA-256 Hash ใน .NET Base Class Library | มาตรฐานความปลอดภัยระดับ FIPS ป้องกันการปลอมแปลงเอกสารได้อย่างสมบูรณ์ |
| **Immutable Storage**| **S3 WORM Object Lock / MinIO** | จัดเก็บไฟล์แบบ Compliance Mode ห้ามลบ ห้ามแก้ | สอดคล้องกับข้อกำหนดทางกฎหมายธุรกรรมทางอิเล็กทรอนิกส์และ พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล |

---

## 🚀 สรุปสถาปัตยกรรม (Architecture Highlights)

- **Legally Binding & Verifiable**: เอกสารทุกฉบับมี Audit Trail ตรวจสอบย้อนหลังได้ พร้อมหลักฐานพิกัดเวลา (Timestamp) และ IP Address
