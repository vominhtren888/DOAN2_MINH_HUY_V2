
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "answers": {
                  Row: {
                    "content": string,"createdAt": string,"id": number,"isCorrect": boolean,"order": number,"questionId": number,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"createdAt"?: string,"id"?: number,"isCorrect"?: boolean,"order"?: number,"questionId": number,"updatedAt"?: string
                  }
                  Update: {
                    "content"?: string,"createdAt"?: string,"id"?: number,"isCorrect"?: boolean,"order"?: number,"questionId"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "answers_questionId_fkey"
      columns: ["questionId"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actorId": number | null,"after": Json | null,"before": Json | null,"createdAt": string,"entity": string,"entityId": string,"id": number,"ip": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actorId"?: number | null,"after"?: Json | null,"before"?: Json | null,"createdAt"?: string,"entity": string,"entityId": string,"id"?: number,"ip"?: string | null
                  }
                  Update: {
                    "action"?: string,"actorId"?: number | null,"after"?: Json | null,"before"?: Json | null,"createdAt"?: string,"entity"?: string,"entityId"?: string,"id"?: number,"ip"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actorId_fkey"
      columns: ["actorId"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "audit_logs_actorId_fkey"
      columns: ["actorId"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "createdAt": string,"id": number,"name": string,"slug": string,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"id"?: number,"name": string,"slug": string,"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"id"?: number,"name"?: string,"slug"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    
                  ]
                },"classes": {
                  Row: {
                    "code": string,"createdAt": string,"endDate": string | null,"id": number,"intakeId": number | null,"licenseClassCode": string,"name": string,"startDate": string,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"createdAt"?: string,"endDate"?: string | null,"id"?: number,"intakeId"?: number | null,"licenseClassCode": string,"name": string,"startDate": string,"updatedAt"?: string
                  }
                  Update: {
                    "code"?: string,"createdAt"?: string,"endDate"?: string | null,"id"?: number,"intakeId"?: number | null,"licenseClassCode"?: string,"name"?: string,"startDate"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "classes_intakeId_fkey"
      columns: ["intakeId"]
isOneToOne: false
      referencedRelation: "cong_khai_intakes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "classes_intakeId_fkey"
      columns: ["intakeId"]
isOneToOne: false
      referencedRelation: "intakes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "classes_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "classes_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"consultations": {
                  Row: {
                    "consentAt": string,"createdAt": string,"fullName": string,"handled": boolean,"id": number,"licenseClass": string | null,"message": string | null,"phone": string,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consentAt": string,"createdAt"?: string,"fullName": string,"handled"?: boolean,"id"?: number,"licenseClass"?: string | null,"message"?: string | null,"phone": string,"updatedAt"?: string
                  }
                  Update: {
                    "consentAt"?: string,"createdAt"?: string,"fullName"?: string,"handled"?: boolean,"id"?: number,"licenseClass"?: string | null,"message"?: string | null,"phone"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consultations_licenseClass_fkey"
      columns: ["licenseClass"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "consultations_licenseClass_fkey"
      columns: ["licenseClass"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"courses": {
                  Row: {
                    "createdAt": string,"description": string,"id": number,"licenseClassCode": string,"transmission": Database["public"]['Enums']["Transmission"],"tuition": number,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"description": string,"id"?: number,"licenseClassCode": string,"transmission": Database["public"]['Enums']["Transmission"],"tuition": number,"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"description"?: string,"id"?: number,"licenseClassCode"?: string,"transmission"?: Database["public"]['Enums']["Transmission"],"tuition"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "courses_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"dat_adjustment_logs": {
                  Row: {
                    "after": NonNullable<Json>,"before": NonNullable<Json>,"createdAt": string,"createdById": number,"id": number,"reason": string,"sessionId": number
                  }
                  ComputedFields: never
                  Insert: {
                    "after": NonNullable<Json>,"before": NonNullable<Json>,"createdAt"?: string,"createdById": number,"id"?: number,"reason": string,"sessionId": number
                  }
                  Update: {
                    "after"?: NonNullable<Json>,"before"?: NonNullable<Json>,"createdAt"?: string,"createdById"?: number,"id"?: number,"reason"?: string,"sessionId"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "dat_adjustment_logs_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "dat_adjustment_logs_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_adjustment_logs_sessionId_fkey"
      columns: ["sessionId"]
isOneToOne: false
      referencedRelation: "dat_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"dat_devices": {
                  Row: {
                    "code": string,"createdAt": string,"id": number,"isActive": boolean,"providerId": number,"updatedAt": string,"vehicleId": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"createdAt"?: string,"id"?: number,"isActive"?: boolean,"providerId": number,"updatedAt"?: string,"vehicleId"?: number | null
                  }
                  Update: {
                    "code"?: string,"createdAt"?: string,"id"?: number,"isActive"?: boolean,"providerId"?: number,"updatedAt"?: string,"vehicleId"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dat_devices_providerId_fkey"
      columns: ["providerId"]
isOneToOne: false
      referencedRelation: "dat_providers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_devices_vehicleId_fkey"
      columns: ["vehicleId"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["id"]
    }
                  ]
                },"dat_import_jobs": {
                  Row: {
                    "createdAt": string,"createdById": number | null,"duplicateRows": number,"errorRows": number,"errors": Json | null,"fileName": string | null,"finishedAt": string | null,"id": number,"importedRows": number,"providerId": number | null,"source": Database["public"]['Enums']["DatSource"],"status": Database["public"]['Enums']["DatImportStatus"],"totalRows": number,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"createdById"?: number | null,"duplicateRows"?: number,"errorRows"?: number,"errors"?: Json | null,"fileName"?: string | null,"finishedAt"?: string | null,"id"?: number,"importedRows"?: number,"providerId"?: number | null,"source": Database["public"]['Enums']["DatSource"],"status"?: Database["public"]['Enums']["DatImportStatus"],"totalRows"?: number,"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"createdById"?: number | null,"duplicateRows"?: number,"errorRows"?: number,"errors"?: Json | null,"fileName"?: string | null,"finishedAt"?: string | null,"id"?: number,"importedRows"?: number,"providerId"?: number | null,"source"?: Database["public"]['Enums']["DatSource"],"status"?: Database["public"]['Enums']["DatImportStatus"],"totalRows"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dat_import_jobs_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "dat_import_jobs_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_import_jobs_providerId_fkey"
      columns: ["providerId"]
isOneToOne: false
      referencedRelation: "dat_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"dat_providers": {
                  Row: {
                    "createdAt": string,"id": number,"isActive": boolean,"name": string,"note": string | null,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"id"?: number,"isActive"?: boolean,"name": string,"note"?: string | null,"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"id"?: number,"isActive"?: boolean,"name"?: string,"note"?: string | null,"updatedAt"?: string
                  }
                  Relationships: [
                    
                  ]
                },"dat_raw_records": {
                  Row: {
                    "createdAt": string,"dedupKey": string,"externalRef": string | null,"id": number,"importJobId": number,"payload": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"dedupKey": string,"externalRef"?: string | null,"id"?: number,"importJobId": number,"payload": NonNullable<Json>
                  }
                  Update: {
                    "createdAt"?: string,"dedupKey"?: string,"externalRef"?: string | null,"id"?: number,"importJobId"?: number,"payload"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "dat_raw_records_importJobId_fkey"
      columns: ["importJobId"]
isOneToOne: false
      referencedRelation: "dat_import_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"dat_requirements": {
                  Row: {
                    "createdAt": string,"licenseClassCode": string,"minHours": number,"minKm": number,"requiresNight": boolean,"transmission": Database["public"]['Enums']["Transmission"],"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"licenseClassCode": string,"minHours": number,"minKm": number,"requiresNight"?: boolean,"transmission": Database["public"]['Enums']["Transmission"],"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"licenseClassCode"?: string,"minHours"?: number,"minKm"?: number,"requiresNight"?: boolean,"transmission"?: Database["public"]['Enums']["Transmission"],"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dat_requirements_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "dat_requirements_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"dat_sessions": {
                  Row: {
                    "createdAt": string,"deviceId": number | null,"distanceMeters": number,"durationSeconds": number,"endedAt": string,"enrollmentId": number,"id": number,"nightSeconds": number | null,"practiceSessionId": number | null,"rawRecordId": number,"source": Database["public"]['Enums']["DatSource"],"startedAt": string,"teacherId": number | null,"updatedAt": string,"vehicleId": number | null,"verification": Database["public"]['Enums']["DatVerification"],"verifiedAt": string | null,"verifiedById": number | null,"dat_kiem_gia_tri": undefined | null
                  }
                  ComputedFields: "dat_kiem_gia_tri"
                  Insert: {
                    "createdAt"?: string,"deviceId"?: number | null,"distanceMeters": number,"durationSeconds": number,"endedAt": string,"enrollmentId": number,"id"?: number,"nightSeconds"?: number | null,"practiceSessionId"?: number | null,"rawRecordId": number,"source": Database["public"]['Enums']["DatSource"],"startedAt": string,"teacherId"?: number | null,"updatedAt"?: string,"vehicleId"?: number | null,"verification"?: Database["public"]['Enums']["DatVerification"],"verifiedAt"?: string | null,"verifiedById"?: number | null
                  }
                  Update: {
                    "createdAt"?: string,"deviceId"?: number | null,"distanceMeters"?: number,"durationSeconds"?: number,"endedAt"?: string,"enrollmentId"?: number,"id"?: number,"nightSeconds"?: number | null,"practiceSessionId"?: number | null,"rawRecordId"?: number,"source"?: Database["public"]['Enums']["DatSource"],"startedAt"?: string,"teacherId"?: number | null,"updatedAt"?: string,"vehicleId"?: number | null,"verification"?: Database["public"]['Enums']["DatVerification"],"verifiedAt"?: string | null,"verifiedById"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dat_sessions_deviceId_fkey"
      columns: ["deviceId"]
isOneToOne: false
      referencedRelation: "dat_devices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_sessions_enrollmentId_fkey"
      columns: ["enrollmentId"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_sessions_practiceSessionId_fkey"
      columns: ["practiceSessionId"]
isOneToOne: false
      referencedRelation: "practice_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_sessions_rawRecordId_fkey"
      columns: ["rawRecordId"]
isOneToOne: false
      referencedRelation: "dat_raw_records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_sessions_teacherId_fkey"
      columns: ["teacherId"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_sessions_vehicleId_fkey"
      columns: ["vehicleId"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dat_sessions_verifiedById_fkey"
      columns: ["verifiedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "dat_sessions_verifiedById_fkey"
      columns: ["verifiedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"enrollments": {
                  Row: {
                    "classId": number | null,"createdAt": string,"endedAt": string | null,"enrolledAt": string,"id": number,"registrationId": number,"status": Database["public"]['Enums']["TrainingStatus"],"studentId": number,"updatedAt": string,"dat_tien_do_cua": Json | null,"gv_tom_tat_hoc_vien": Json | null,"trong_pham_vi": boolean | null
                  }
                  ComputedFields: "dat_tien_do_cua" | "gv_tom_tat_hoc_vien" | "trong_pham_vi"
                  Insert: {
                    "classId"?: number | null,"createdAt"?: string,"endedAt"?: string | null,"enrolledAt"?: string,"id"?: number,"registrationId": number,"status"?: Database["public"]['Enums']["TrainingStatus"],"studentId": number,"updatedAt"?: string
                  }
                  Update: {
                    "classId"?: number | null,"createdAt"?: string,"endedAt"?: string | null,"enrolledAt"?: string,"id"?: number,"registrationId"?: number,"status"?: Database["public"]['Enums']["TrainingStatus"],"studentId"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrollments_classId_fkey"
      columns: ["classId"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_registrationId_fkey"
      columns: ["registrationId"]
isOneToOne: false
      referencedRelation: "registrations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_studentId_fkey"
      columns: ["studentId"]
isOneToOne: false
      referencedRelation: "student_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_attempt_answers": {
                  Row: {
                    "attemptId": number,"isCorrect": boolean | null,"isCritical": boolean,"order": number,"questionId": number,"selectedAnswerId": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attemptId": number,"isCorrect"?: boolean | null,"isCritical": boolean,"order": number,"questionId": number,"selectedAnswerId"?: number | null
                  }
                  Update: {
                    "attemptId"?: number,"isCorrect"?: boolean | null,"isCritical"?: boolean,"order"?: number,"questionId"?: number,"selectedAnswerId"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_attempt_answers_attemptId_fkey"
      columns: ["attemptId"]
isOneToOne: false
      referencedRelation: "exam_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_attempt_answers_questionId_fkey"
      columns: ["questionId"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_attempt_answers_selectedAnswerId_fkey"
      columns: ["selectedAnswerId"]
isOneToOne: false
      referencedRelation: "answers"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_attempts": {
                  Row: {
                    "correctCount": number | null,"createdAt": string,"enrollmentId": number,"examConfigId": number,"failedCritical": boolean | null,"id": number,"paperId": number | null,"passed": boolean | null,"startedAt": string,"submittedAt": string | null,"updatedAt": string,"thi_dong_luot": Json | null
                  }
                  ComputedFields: "thi_dong_luot"
                  Insert: {
                    "correctCount"?: number | null,"createdAt"?: string,"enrollmentId": number,"examConfigId": number,"failedCritical"?: boolean | null,"id"?: number,"paperId"?: number | null,"passed"?: boolean | null,"startedAt"?: string,"submittedAt"?: string | null,"updatedAt"?: string
                  }
                  Update: {
                    "correctCount"?: number | null,"createdAt"?: string,"enrollmentId"?: number,"examConfigId"?: number,"failedCritical"?: boolean | null,"id"?: number,"paperId"?: number | null,"passed"?: boolean | null,"startedAt"?: string,"submittedAt"?: string | null,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_attempts_enrollmentId_fkey"
      columns: ["enrollmentId"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_attempts_examConfigId_fkey"
      columns: ["examConfigId"]
isOneToOne: false
      referencedRelation: "exam_configs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_attempts_paperId_fkey"
      columns: ["paperId"]
isOneToOne: false
      referencedRelation: "exam_papers"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_configs": {
                  Row: {
                    "createdAt": string,"criticalCount": number,"durationMinutes": number,"effectiveFrom": string,"id": number,"licenseClassCode": string,"passScore": number,"questionCount": number,"updatedAt": string,"json_cau_hinh_thi": Json | null
                  }
                  ComputedFields: "json_cau_hinh_thi"
                  Insert: {
                    "createdAt"?: string,"criticalCount": number,"durationMinutes": number,"effectiveFrom": string,"id"?: number,"licenseClassCode": string,"passScore": number,"questionCount": number,"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"criticalCount"?: number,"durationMinutes"?: number,"effectiveFrom"?: string,"id"?: number,"licenseClassCode"?: string,"passScore"?: number,"questionCount"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_configs_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "exam_configs_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"exam_paper_questions": {
                  Row: {
                    "order": number,"paperId": number,"questionId": number
                  }
                  ComputedFields: never
                  Insert: {
                    "order": number,"paperId": number,"questionId": number
                  }
                  Update: {
                    "order"?: number,"paperId"?: number,"questionId"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_paper_questions_paperId_fkey"
      columns: ["paperId"]
isOneToOne: false
      referencedRelation: "exam_papers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_paper_questions_questionId_fkey"
      columns: ["questionId"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_papers": {
                  Row: {
                    "createdAt": string,"examConfigId": number,"id": number,"isActive": boolean,"number": number,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"examConfigId": number,"id"?: number,"isActive"?: boolean,"number": number,"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"examConfigId"?: number,"id"?: number,"isActive"?: boolean,"number"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_papers_examConfigId_fkey"
      columns: ["examConfigId"]
isOneToOne: false
      referencedRelation: "exam_configs"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_registrations": {
                  Row: {
                    "approvedAt": string | null,"approvedById": number | null,"createdAt": string,"eligibilitySnapshot": Json | null,"enrollmentId": number,"id": number,"result": Database["public"]['Enums']["ExamResult"] | null,"resultNote": string | null,"resultRecordedById": number | null,"sessionId": number,"simulationScore": number | null,"status": Database["public"]['Enums']["ExamRegStatus"],"teacherComment": string | null,"teacherConfirmedAt": string | null,"teacherConfirmedById": number | null,"teacherReadinessConfirmed": boolean,"updatedAt": string,"dieu_kien_du_thi": Json | null,"json_dang_ky_thi": Json | null
                  }
                  ComputedFields: "dieu_kien_du_thi" | "json_dang_ky_thi"
                  Insert: {
                    "approvedAt"?: string | null,"approvedById"?: number | null,"createdAt"?: string,"eligibilitySnapshot"?: Json | null,"enrollmentId": number,"id"?: number,"result"?: Database["public"]['Enums']["ExamResult"] | null,"resultNote"?: string | null,"resultRecordedById"?: number | null,"sessionId": number,"simulationScore"?: number | null,"status"?: Database["public"]['Enums']["ExamRegStatus"],"teacherComment"?: string | null,"teacherConfirmedAt"?: string | null,"teacherConfirmedById"?: number | null,"teacherReadinessConfirmed"?: boolean,"updatedAt"?: string
                  }
                  Update: {
                    "approvedAt"?: string | null,"approvedById"?: number | null,"createdAt"?: string,"eligibilitySnapshot"?: Json | null,"enrollmentId"?: number,"id"?: number,"result"?: Database["public"]['Enums']["ExamResult"] | null,"resultNote"?: string | null,"resultRecordedById"?: number | null,"sessionId"?: number,"simulationScore"?: number | null,"status"?: Database["public"]['Enums']["ExamRegStatus"],"teacherComment"?: string | null,"teacherConfirmedAt"?: string | null,"teacherConfirmedById"?: number | null,"teacherReadinessConfirmed"?: boolean,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_registrations_approvedById_fkey"
      columns: ["approvedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "exam_registrations_approvedById_fkey"
      columns: ["approvedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_registrations_enrollmentId_fkey"
      columns: ["enrollmentId"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_registrations_resultRecordedById_fkey"
      columns: ["resultRecordedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "exam_registrations_resultRecordedById_fkey"
      columns: ["resultRecordedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_registrations_sessionId_fkey"
      columns: ["sessionId"]
isOneToOne: false
      referencedRelation: "exam_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_registrations_teacherConfirmedById_fkey"
      columns: ["teacherConfirmedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "exam_registrations_teacherConfirmedById_fkey"
      columns: ["teacherConfirmedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_sessions": {
                  Row: {
                    "createdAt": string,"createdById": number,"examDate": string,"id": number,"kind": Database["public"]['Enums']["ExamKind"],"licenseClassCode": string,"location": string | null,"note": string | null,"tuitionDueDate": string,"updatedAt": string,"json_ky_thi": Json | null
                  }
                  ComputedFields: "json_ky_thi"
                  Insert: {
                    "createdAt"?: string,"createdById": number,"examDate": string,"id"?: number,"kind": Database["public"]['Enums']["ExamKind"],"licenseClassCode": string,"location"?: string | null,"note"?: string | null,"tuitionDueDate": string,"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"createdById"?: number,"examDate"?: string,"id"?: number,"kind"?: Database["public"]['Enums']["ExamKind"],"licenseClassCode"?: string,"location"?: string | null,"note"?: string | null,"tuitionDueDate"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_sessions_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "exam_sessions_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_sessions_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "exam_sessions_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"extra_practice_bookings": {
                  Row: {
                    "amount": number,"createdAt": string,"endsAt": string,"enrollmentId": number,"feeId": number | null,"hourlyRate": number,"hours": number,"id": number,"reviewedAt": string | null,"reviewedById": number | null,"reviewNote": string | null,"scheduleId": number | null,"startsAt": string,"status": Database["public"]['Enums']["BookingStatus"],"studentNote": string | null,"teacherId": number | null,"updatedAt": string,"vehicleId": number | null,"json_dat_them": Json | null
                  }
                  ComputedFields: "json_dat_them"
                  Insert: {
                    "amount": number,"createdAt"?: string,"endsAt": string,"enrollmentId": number,"feeId"?: number | null,"hourlyRate": number,"hours": number,"id"?: number,"reviewedAt"?: string | null,"reviewedById"?: number | null,"reviewNote"?: string | null,"scheduleId"?: number | null,"startsAt": string,"status"?: Database["public"]['Enums']["BookingStatus"],"studentNote"?: string | null,"teacherId"?: number | null,"updatedAt"?: string,"vehicleId"?: number | null
                  }
                  Update: {
                    "amount"?: number,"createdAt"?: string,"endsAt"?: string,"enrollmentId"?: number,"feeId"?: number | null,"hourlyRate"?: number,"hours"?: number,"id"?: number,"reviewedAt"?: string | null,"reviewedById"?: number | null,"reviewNote"?: string | null,"scheduleId"?: number | null,"startsAt"?: string,"status"?: Database["public"]['Enums']["BookingStatus"],"studentNote"?: string | null,"teacherId"?: number | null,"updatedAt"?: string,"vehicleId"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "extra_practice_bookings_enrollmentId_fkey"
      columns: ["enrollmentId"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "extra_practice_bookings_feeId_fkey"
      columns: ["feeId"]
isOneToOne: false
      referencedRelation: "incidental_fees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "extra_practice_bookings_reviewedById_fkey"
      columns: ["reviewedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "extra_practice_bookings_reviewedById_fkey"
      columns: ["reviewedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "extra_practice_bookings_scheduleId_fkey"
      columns: ["scheduleId"]
isOneToOne: false
      referencedRelation: "practice_schedules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "extra_practice_bookings_teacherId_fkey"
      columns: ["teacherId"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "extra_practice_bookings_vehicleId_fkey"
      columns: ["vehicleId"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["id"]
    }
                  ]
                },"faqs": {
                  Row: {
                    "answer": string,"createdAt": string,"group": string,"id": number,"order": number,"question": string,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"createdAt"?: string,"group": string,"id"?: number,"order"?: number,"question": string,"updatedAt"?: string
                  }
                  Update: {
                    "answer"?: string,"createdAt"?: string,"group"?: string,"id"?: number,"order"?: number,"question"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    
                  ]
                },"fee_installments": {
                  Row: {
                    "amount": number,"courseId": number,"createdAt": string,"dueNote": string,"id": number,"order": number,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"courseId": number,"createdAt"?: string,"dueNote": string,"id"?: number,"order": number,"updatedAt"?: string
                  }
                  Update: {
                    "amount"?: number,"courseId"?: number,"createdAt"?: string,"dueNote"?: string,"id"?: number,"order"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_installments_courseId_fkey"
      columns: ["courseId"]
isOneToOne: false
      referencedRelation: "cong_khai_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_installments_courseId_fkey"
      columns: ["courseId"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"he_thong_khoa": {
                  Row: {
                    "gia_tri": string,"ten": string
                  }
                  ComputedFields: never
                  Insert: {
                    "gia_tri": string,"ten": string
                  }
                  Update: {
                    "gia_tri"?: string,"ten"?: string
                  }
                  Relationships: [
                    
                  ]
                },"incidental_fees": {
                  Row: {
                    "amount": number,"createdAt": string,"createdById": number,"description": string | null,"id": number,"paidAt": string | null,"recordedById": number | null,"registrationId": number,"status": Database["public"]['Enums']["FeeStatus"],"type": Database["public"]['Enums']["FeeType"],"updatedAt": string,"json_phi": Json | null
                  }
                  ComputedFields: "json_phi"
                  Insert: {
                    "amount": number,"createdAt"?: string,"createdById": number,"description"?: string | null,"id"?: number,"paidAt"?: string | null,"recordedById"?: number | null,"registrationId": number,"status"?: Database["public"]['Enums']["FeeStatus"],"type": Database["public"]['Enums']["FeeType"],"updatedAt"?: string
                  }
                  Update: {
                    "amount"?: number,"createdAt"?: string,"createdById"?: number,"description"?: string | null,"id"?: number,"paidAt"?: string | null,"recordedById"?: number | null,"registrationId"?: number,"status"?: Database["public"]['Enums']["FeeStatus"],"type"?: Database["public"]['Enums']["FeeType"],"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "incidental_fees_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "incidental_fees_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidental_fees_recordedById_fkey"
      columns: ["recordedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "incidental_fees_recordedById_fkey"
      columns: ["recordedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidental_fees_registrationId_fkey"
      columns: ["registrationId"]
isOneToOne: false
      referencedRelation: "registrations"
      referencedColumns: ["id"]
    }
                  ]
                },"intakes": {
                  Row: {
                    "capacity": number,"createdAt": string,"id": number,"licenseClassCode": string,"startDate": string,"status": Database["public"]['Enums']["IntakeStatus"],"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity": number,"createdAt"?: string,"id"?: number,"licenseClassCode": string,"startDate": string,"status"?: Database["public"]['Enums']["IntakeStatus"],"updatedAt"?: string
                  }
                  Update: {
                    "capacity"?: number,"createdAt"?: string,"id"?: number,"licenseClassCode"?: string,"startDate"?: string,"status"?: Database["public"]['Enums']["IntakeStatus"],"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "intakes_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "intakes_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"learning_modules": {
                  Row: {
                    "createdAt": string,"id": number,"isPublished": boolean,"licenseClassCode": string | null,"order": number,"title": string,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"id"?: number,"isPublished"?: boolean,"licenseClassCode"?: string | null,"order"?: number,"title": string,"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"id"?: number,"isPublished"?: boolean,"licenseClassCode"?: string | null,"order"?: number,"title"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "learning_modules_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "learning_modules_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"learning_resources": {
                  Row: {
                    "createdAt": string,"id": number,"lessonId": number,"order": number,"title": string,"type": Database["public"]['Enums']["ResourceType"],"updatedAt": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"id"?: number,"lessonId": number,"order"?: number,"title": string,"type": Database["public"]['Enums']["ResourceType"],"updatedAt"?: string,"url": string
                  }
                  Update: {
                    "createdAt"?: string,"id"?: number,"lessonId"?: number,"order"?: number,"title"?: string,"type"?: Database["public"]['Enums']["ResourceType"],"updatedAt"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "learning_resources_lessonId_fkey"
      columns: ["lessonId"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lessons": {
                  Row: {
                    "content": string | null,"createdAt": string,"id": number,"isPublished": boolean,"moduleId": number,"order": number,"title": string,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: string | null,"createdAt"?: string,"id"?: number,"isPublished"?: boolean,"moduleId": number,"order"?: number,"title": string,"updatedAt"?: string
                  }
                  Update: {
                    "content"?: string | null,"createdAt"?: string,"id"?: number,"isPublished"?: boolean,"moduleId"?: number,"order"?: number,"title"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lessons_moduleId_fkey"
      columns: ["moduleId"]
isOneToOne: false
      referencedRelation: "learning_modules"
      referencedColumns: ["id"]
    }
                  ]
                },"license_classes": {
                  Row: {
                    "code": string,"createdAt": string,"minAge": number,"name": string,"trainingHoursAuto": number,"trainingHoursManual": number,"trainingKm": number,"updatedAt": string,"validityYears": number,"vehicles": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"createdAt"?: string,"minAge": number,"name": string,"trainingHoursAuto": number,"trainingHoursManual": number,"trainingKm": number,"updatedAt"?: string,"validityYears": number,"vehicles": string
                  }
                  Update: {
                    "code"?: string,"createdAt"?: string,"minAge"?: number,"name"?: string,"trainingHoursAuto"?: number,"trainingHoursManual"?: number,"trainingKm"?: number,"updatedAt"?: string,"validityYears"?: number,"vehicles"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_recipients": {
                  Row: {
                    "createdAt": string,"emailError": string | null,"emailSentAt": string | null,"emailStatus": Database["public"]['Enums']["EmailStatus"],"notificationId": number,"readAt": string | null,"updatedAt": string,"userId": number
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"emailError"?: string | null,"emailSentAt"?: string | null,"emailStatus"?: Database["public"]['Enums']["EmailStatus"],"notificationId": number,"readAt"?: string | null,"updatedAt"?: string,"userId": number
                  }
                  Update: {
                    "createdAt"?: string,"emailError"?: string | null,"emailSentAt"?: string | null,"emailStatus"?: Database["public"]['Enums']["EmailStatus"],"notificationId"?: number,"readAt"?: string | null,"updatedAt"?: string,"userId"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_recipients_notificationId_fkey"
      columns: ["notificationId"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_recipients_userId_fkey"
      columns: ["userId"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "notification_recipients_userId_fkey"
      columns: ["userId"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"createdAt": string,"createdById": number | null,"id": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"createdAt"?: string,"createdById"?: number | null,"id"?: number,"title": string
                  }
                  Update: {
                    "body"?: string,"createdAt"?: string,"createdById"?: number | null,"id"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "notifications_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"channel": Database["public"]['Enums']["PaymentChannel"],"checkoutUrl": string | null,"createdAt": string,"id": number,"installment": number | null,"orderCode": number,"paidAt": string | null,"recordedById": number | null,"registrationId": number,"status": Database["public"]['Enums']["PaymentStatus"],"transactionRef": string | null,"updatedAt": string,"webhookData": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"channel": Database["public"]['Enums']["PaymentChannel"],"checkoutUrl"?: string | null,"createdAt"?: string,"id"?: number,"installment"?: number | null,"orderCode"?: number,"paidAt"?: string | null,"recordedById"?: number | null,"registrationId": number,"status"?: Database["public"]['Enums']["PaymentStatus"],"transactionRef"?: string | null,"updatedAt"?: string,"webhookData"?: Json | null
                  }
                  Update: {
                    "amount"?: number,"channel"?: Database["public"]['Enums']["PaymentChannel"],"checkoutUrl"?: string | null,"createdAt"?: string,"id"?: number,"installment"?: number | null,"orderCode"?: number,"paidAt"?: string | null,"recordedById"?: number | null,"registrationId"?: number,"status"?: Database["public"]['Enums']["PaymentStatus"],"transactionRef"?: string | null,"updatedAt"?: string,"webhookData"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_recordedById_fkey"
      columns: ["recordedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "payments_recordedById_fkey"
      columns: ["recordedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_registrationId_fkey"
      columns: ["registrationId"]
isOneToOne: false
      referencedRelation: "registrations"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "categoryId": number,"content": string,"createdAt": string,"id": number,"imageUrl": string | null,"publishedAt": string | null,"slug": string,"summary": string,"title": string,"updatedAt": string,"json_bai_viet_qt": Json | null
                  }
                  ComputedFields: "json_bai_viet_qt"
                  Insert: {
                    "categoryId": number,"content": string,"createdAt"?: string,"id"?: number,"imageUrl"?: string | null,"publishedAt"?: string | null,"slug": string,"summary": string,"title": string,"updatedAt": string
                  }
                  Update: {
                    "categoryId"?: number,"content"?: string,"createdAt"?: string,"id"?: number,"imageUrl"?: string | null,"publishedAt"?: string | null,"slug"?: string,"summary"?: string,"title"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_categoryId_fkey"
      columns: ["categoryId"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_categoryId_fkey"
      columns: ["categoryId"]
isOneToOne: false
      referencedRelation: "cong_khai_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"practice_evaluations": {
                  Row: {
                    "comment": string | null,"createdAt": string,"id": number,"result": Database["public"]['Enums']["SkillResult"],"sessionId": number,"skill": string,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"createdAt"?: string,"id"?: number,"result": Database["public"]['Enums']["SkillResult"],"sessionId": number,"skill": string,"updatedAt"?: string
                  }
                  Update: {
                    "comment"?: string | null,"createdAt"?: string,"id"?: number,"result"?: Database["public"]['Enums']["SkillResult"],"sessionId"?: number,"skill"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "practice_evaluations_sessionId_fkey"
      columns: ["sessionId"]
isOneToOne: false
      referencedRelation: "practice_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"practice_schedules": {
                  Row: {
                    "confirmedAt": string | null,"content": string | null,"createdAt": string,"createdById": number,"endsAt": string,"enrollmentId": number,"id": number,"startsAt": string,"status": Database["public"]['Enums']["ScheduleStatus"],"teacherId": number,"updatedAt": string,"vehicleId": number | null,"json_lich_thuc_hanh": Json | null,"kiem_lich_thuc_hanh": undefined | null
                  }
                  ComputedFields: "json_lich_thuc_hanh" | "kiem_lich_thuc_hanh"
                  Insert: {
                    "confirmedAt"?: string | null,"content"?: string | null,"createdAt"?: string,"createdById": number,"endsAt": string,"enrollmentId": number,"id"?: number,"startsAt": string,"status"?: Database["public"]['Enums']["ScheduleStatus"],"teacherId": number,"updatedAt"?: string,"vehicleId"?: number | null
                  }
                  Update: {
                    "confirmedAt"?: string | null,"content"?: string | null,"createdAt"?: string,"createdById"?: number,"endsAt"?: string,"enrollmentId"?: number,"id"?: number,"startsAt"?: string,"status"?: Database["public"]['Enums']["ScheduleStatus"],"teacherId"?: number,"updatedAt"?: string,"vehicleId"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "practice_schedules_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "practice_schedules_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "practice_schedules_enrollmentId_fkey"
      columns: ["enrollmentId"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "practice_schedules_teacherId_fkey"
      columns: ["teacherId"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "practice_schedules_vehicleId_fkey"
      columns: ["vehicleId"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["id"]
    }
                  ]
                },"practice_sessions": {
                  Row: {
                    "attendance": Database["public"]['Enums']["Attendance"],"comment": string | null,"content": string | null,"createdAt": string,"endedAt": string | null,"id": number,"recordedById": number,"scheduleId": number,"startedAt": string | null,"updatedAt": string,"vehicleId": number | null,"visibleToStudent": boolean,"json_buoi_thuc_hanh": Json | null
                  }
                  ComputedFields: "json_buoi_thuc_hanh"
                  Insert: {
                    "attendance": Database["public"]['Enums']["Attendance"],"comment"?: string | null,"content"?: string | null,"createdAt"?: string,"endedAt"?: string | null,"id"?: number,"recordedById": number,"scheduleId": number,"startedAt"?: string | null,"updatedAt"?: string,"vehicleId"?: number | null,"visibleToStudent"?: boolean
                  }
                  Update: {
                    "attendance"?: Database["public"]['Enums']["Attendance"],"comment"?: string | null,"content"?: string | null,"createdAt"?: string,"endedAt"?: string | null,"id"?: number,"recordedById"?: number,"scheduleId"?: number,"startedAt"?: string | null,"updatedAt"?: string,"vehicleId"?: number | null,"visibleToStudent"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "practice_sessions_recordedById_fkey"
      columns: ["recordedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "practice_sessions_recordedById_fkey"
      columns: ["recordedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "practice_sessions_scheduleId_fkey"
      columns: ["scheduleId"]
isOneToOne: false
      referencedRelation: "practice_schedules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "practice_sessions_vehicleId_fkey"
      columns: ["vehicleId"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["id"]
    }
                  ]
                },"question_license_classes": {
                  Row: {
                    "licenseClassCode": string,"questionId": number
                  }
                  ComputedFields: never
                  Insert: {
                    "licenseClassCode": string,"questionId": number
                  }
                  Update: {
                    "licenseClassCode"?: string,"questionId"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "question_license_classes_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "question_license_classes_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "question_license_classes_questionId_fkey"
      columns: ["questionId"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    }
                  ]
                },"questions": {
                  Row: {
                    "content": string,"createdAt": string,"explanation": string | null,"id": number,"imageUrl": string | null,"isActive": boolean,"isCritical": boolean,"moduleId": number | null,"updatedAt": string,"json_cau_hoi_qt": Json | null
                  }
                  ComputedFields: "json_cau_hoi_qt"
                  Insert: {
                    "content": string,"createdAt"?: string,"explanation"?: string | null,"id"?: number,"imageUrl"?: string | null,"isActive"?: boolean,"isCritical"?: boolean,"moduleId"?: number | null,"updatedAt"?: string
                  }
                  Update: {
                    "content"?: string,"createdAt"?: string,"explanation"?: string | null,"id"?: number,"imageUrl"?: string | null,"isActive"?: boolean,"isCritical"?: boolean,"moduleId"?: number | null,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_moduleId_fkey"
      columns: ["moduleId"]
isOneToOne: false
      referencedRelation: "learning_modules"
      referencedColumns: ["id"]
    }
                  ]
                },"registration_logs": {
                  Row: {
                    "changedById": number | null,"createdAt": string,"id": number,"newStatus": Database["public"]['Enums']["RegistrationStatus"],"note": string | null,"oldStatus": Database["public"]['Enums']["RegistrationStatus"],"registrationId": number
                  }
                  ComputedFields: never
                  Insert: {
                    "changedById"?: number | null,"createdAt"?: string,"id"?: number,"newStatus": Database["public"]['Enums']["RegistrationStatus"],"note"?: string | null,"oldStatus": Database["public"]['Enums']["RegistrationStatus"],"registrationId": number
                  }
                  Update: {
                    "changedById"?: number | null,"createdAt"?: string,"id"?: number,"newStatus"?: Database["public"]['Enums']["RegistrationStatus"],"note"?: string | null,"oldStatus"?: Database["public"]['Enums']["RegistrationStatus"],"registrationId"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "registration_logs_changedById_fkey"
      columns: ["changedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "registration_logs_changedById_fkey"
      columns: ["changedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "registration_logs_registrationId_fkey"
      columns: ["registrationId"]
isOneToOne: false
      referencedRelation: "registrations"
      referencedColumns: ["id"]
    }
                  ]
                },"registrations": {
                  Row: {
                    "address": string,"birthDate": string,"code": string,"consentAt": string,"courseId": number,"createdAt": string,"currentLicense": string | null,"email": string | null,"feeSchedule": (number)[] | null,"fullName": string,"id": number,"installment2DueDate": string | null,"intakeId": number | null,"leadSource": Database["public"]['Enums']["LeadSource"] | null,"nationalId": string,"nationalIdHash": string,"nextCallbackAt": string | null,"note": string | null,"phone": string,"status": Database["public"]['Enums']["RegistrationStatus"],"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"birthDate": string,"code": string,"consentAt": string,"courseId": number,"createdAt"?: string,"currentLicense"?: string | null,"email"?: string | null,"feeSchedule"?: (number)[] | null,"fullName": string,"id"?: number,"installment2DueDate"?: string | null,"intakeId"?: number | null,"leadSource"?: Database["public"]['Enums']["LeadSource"] | null,"nationalId": string,"nationalIdHash": string,"nextCallbackAt"?: string | null,"note"?: string | null,"phone": string,"status"?: Database["public"]['Enums']["RegistrationStatus"],"updatedAt"?: string
                  }
                  Update: {
                    "address"?: string,"birthDate"?: string,"code"?: string,"consentAt"?: string,"courseId"?: number,"createdAt"?: string,"currentLicense"?: string | null,"email"?: string | null,"feeSchedule"?: (number)[] | null,"fullName"?: string,"id"?: number,"installment2DueDate"?: string | null,"intakeId"?: number | null,"leadSource"?: Database["public"]['Enums']["LeadSource"] | null,"nationalId"?: string,"nationalIdHash"?: string,"nextCallbackAt"?: string | null,"note"?: string | null,"phone"?: string,"status"?: Database["public"]['Enums']["RegistrationStatus"],"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "registrations_courseId_fkey"
      columns: ["courseId"]
isOneToOne: false
      referencedRelation: "cong_khai_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "registrations_courseId_fkey"
      columns: ["courseId"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "registrations_intakeId_fkey"
      columns: ["intakeId"]
isOneToOne: false
      referencedRelation: "cong_khai_intakes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "registrations_intakeId_fkey"
      columns: ["intakeId"]
isOneToOne: false
      referencedRelation: "intakes"
      referencedColumns: ["id"]
    }
                  ]
                },"reminder_logs": {
                  Row: {
                    "id": number,"notificationId": number | null,"sentAt": string,"targetId": number,"type": Database["public"]['Enums']["ReminderType"],"userId": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"notificationId"?: number | null,"sentAt"?: string,"targetId": number,"type": Database["public"]['Enums']["ReminderType"],"userId": number
                  }
                  Update: {
                    "id"?: number,"notificationId"?: number | null,"sentAt"?: string,"targetId"?: number,"type"?: Database["public"]['Enums']["ReminderType"],"userId"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminder_logs_notificationId_fkey"
      columns: ["notificationId"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_logs_userId_fkey"
      columns: ["userId"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "reminder_logs_userId_fkey"
      columns: ["userId"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "createdAt": string,"key": string,"updatedAt": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"key": string,"updatedAt"?: string,"value": string
                  }
                  Update: {
                    "createdAt"?: string,"key"?: string,"updatedAt"?: string,"value"?: string
                  }
                  Relationships: [
                    
                  ]
                },"student_documents": {
                  Row: {
                    "createdAt": string,"id": number,"note": string | null,"registrationId": number,"status": Database["public"]['Enums']["DocumentStatus"],"type": Database["public"]['Enums']["DocumentType"],"updatedAt": string,"verifiedAt": string | null,"verifiedById": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"id"?: number,"note"?: string | null,"registrationId": number,"status"?: Database["public"]['Enums']["DocumentStatus"],"type": Database["public"]['Enums']["DocumentType"],"updatedAt"?: string,"verifiedAt"?: string | null,"verifiedById"?: number | null
                  }
                  Update: {
                    "createdAt"?: string,"id"?: number,"note"?: string | null,"registrationId"?: number,"status"?: Database["public"]['Enums']["DocumentStatus"],"type"?: Database["public"]['Enums']["DocumentType"],"updatedAt"?: string,"verifiedAt"?: string | null,"verifiedById"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_documents_registrationId_fkey"
      columns: ["registrationId"]
isOneToOne: false
      referencedRelation: "registrations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_documents_verifiedById_fkey"
      columns: ["verifiedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "student_documents_verifiedById_fkey"
      columns: ["verifiedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"student_lesson_progress": {
                  Row: {
                    "completedAt": string | null,"createdAt": string,"enrollmentId": number,"lessonId": number,"openedAt": string,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completedAt"?: string | null,"createdAt"?: string,"enrollmentId": number,"lessonId": number,"openedAt"?: string,"updatedAt"?: string
                  }
                  Update: {
                    "completedAt"?: string | null,"createdAt"?: string,"enrollmentId"?: number,"lessonId"?: number,"openedAt"?: string,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_lesson_progress_enrollmentId_fkey"
      columns: ["enrollmentId"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_lesson_progress_lessonId_fkey"
      columns: ["lessonId"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"student_profiles": {
                  Row: {
                    "createdAt": string,"id": number,"note": string | null,"updatedAt": string,"userId": number
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"id"?: number,"note"?: string | null,"updatedAt"?: string,"userId": number
                  }
                  Update: {
                    "createdAt"?: string,"id"?: number,"note"?: string | null,"updatedAt"?: string,"userId"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_profiles_userId_fkey"
      columns: ["userId"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "student_profiles_userId_fkey"
      columns: ["userId"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_assignments": {
                  Row: {
                    "assignedById": number,"createdAt": string,"endedAt": string | null,"enrollmentId": number,"id": number,"reason": string | null,"startedAt": string,"teacherId": number,"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignedById": number,"createdAt"?: string,"endedAt"?: string | null,"enrollmentId": number,"id"?: number,"reason"?: string | null,"startedAt"?: string,"teacherId": number,"updatedAt"?: string
                  }
                  Update: {
                    "assignedById"?: number,"createdAt"?: string,"endedAt"?: string | null,"enrollmentId"?: number,"id"?: number,"reason"?: string | null,"startedAt"?: string,"teacherId"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_assignments_assignedById_fkey"
      columns: ["assignedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "teacher_assignments_assignedById_fkey"
      columns: ["assignedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_assignments_enrollmentId_fkey"
      columns: ["enrollmentId"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_assignments_teacherId_fkey"
      columns: ["teacherId"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_availabilities": {
                  Row: {
                    "createdAt": string,"endsAt": string,"id": number,"note": string | null,"startsAt": string,"teacherId": number,"type": Database["public"]['Enums']["AvailabilityType"],"updatedAt": string,"json_lich_ranh": Json | null
                  }
                  ComputedFields: "json_lich_ranh"
                  Insert: {
                    "createdAt"?: string,"endsAt": string,"id"?: number,"note"?: string | null,"startsAt": string,"teacherId": number,"type": Database["public"]['Enums']["AvailabilityType"],"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"endsAt"?: string,"id"?: number,"note"?: string | null,"startsAt"?: string,"teacherId"?: number,"type"?: Database["public"]['Enums']["AvailabilityType"],"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_availabilities_teacherId_fkey"
      columns: ["teacherId"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_profiles": {
                  Row: {
                    "createdAt": string,"id": number,"note": string | null,"updatedAt": string,"userId": number
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"id"?: number,"note"?: string | null,"updatedAt"?: string,"userId": number
                  }
                  Update: {
                    "createdAt"?: string,"id"?: number,"note"?: string | null,"updatedAt"?: string,"userId"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_profiles_userId_fkey"
      columns: ["userId"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "teacher_profiles_userId_fkey"
      columns: ["userId"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_requests": {
                  Row: {
                    "content": string,"createdAt": string,"enrollmentId": number,"id": number,"requestedById": number,"reviewedAt": string | null,"reviewedById": number | null,"reviewNote": string | null,"status": Database["public"]['Enums']["TeacherRequestStatus"],"type": Database["public"]['Enums']["TeacherRequestType"],"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"createdAt"?: string,"enrollmentId": number,"id"?: number,"requestedById": number,"reviewedAt"?: string | null,"reviewedById"?: number | null,"reviewNote"?: string | null,"status"?: Database["public"]['Enums']["TeacherRequestStatus"],"type": Database["public"]['Enums']["TeacherRequestType"],"updatedAt"?: string
                  }
                  Update: {
                    "content"?: string,"createdAt"?: string,"enrollmentId"?: number,"id"?: number,"requestedById"?: number,"reviewedAt"?: string | null,"reviewedById"?: number | null,"reviewNote"?: string | null,"status"?: Database["public"]['Enums']["TeacherRequestStatus"],"type"?: Database["public"]['Enums']["TeacherRequestType"],"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_requests_enrollmentId_fkey"
      columns: ["enrollmentId"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_requests_requestedById_fkey"
      columns: ["requestedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "teacher_requests_requestedById_fkey"
      columns: ["requestedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_requests_reviewedById_fkey"
      columns: ["reviewedById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "teacher_requests_reviewedById_fkey"
      columns: ["reviewedById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"theory_schedules": {
                  Row: {
                    "classId": number,"content": string | null,"createdAt": string,"createdById": number,"endsAt": string,"id": number,"meetingUrl": string | null,"room": string | null,"startsAt": string,"status": Database["public"]['Enums']["ScheduleStatus"],"teacherId": number,"updatedAt": string,"json_buoi_ly_thuyet": Json | null
                  }
                  ComputedFields: "json_buoi_ly_thuyet"
                  Insert: {
                    "classId": number,"content"?: string | null,"createdAt"?: string,"createdById": number,"endsAt": string,"id"?: number,"meetingUrl"?: string | null,"room"?: string | null,"startsAt": string,"status"?: Database["public"]['Enums']["ScheduleStatus"],"teacherId": number,"updatedAt"?: string
                  }
                  Update: {
                    "classId"?: number,"content"?: string | null,"createdAt"?: string,"createdById"?: number,"endsAt"?: string,"id"?: number,"meetingUrl"?: string | null,"room"?: string | null,"startsAt"?: string,"status"?: Database["public"]['Enums']["ScheduleStatus"],"teacherId"?: number,"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "theory_schedules_classId_fkey"
      columns: ["classId"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "theory_schedules_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["legacy_user_id"]
    },{
      foreignKeyName: "theory_schedules_createdById_fkey"
      columns: ["createdById"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "theory_schedules_teacherId_fkey"
      columns: ["teacherId"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"users": {
                  Row: {
                    "authId": string | null,"createdAt": string,"email": string,"id": number,"isActive": boolean,"name": string,"passwordHash": string | null,"role": Database["public"]['Enums']["Role"],"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "authId"?: string | null,"createdAt"?: string,"email": string,"id"?: number,"isActive"?: boolean,"name": string,"passwordHash"?: string | null,"role": Database["public"]['Enums']["Role"],"updatedAt"?: string
                  }
                  Update: {
                    "authId"?: string | null,"createdAt"?: string,"email"?: string,"id"?: number,"isActive"?: boolean,"name"?: string,"passwordHash"?: string | null,"role"?: Database["public"]['Enums']["Role"],"updatedAt"?: string
                  }
                  Relationships: [
                    
                  ]
                },"vehicles": {
                  Row: {
                    "createdAt": string,"id": number,"isActive": boolean,"licenseClassCode": string,"note": string | null,"plate": string,"transmission": Database["public"]['Enums']["Transmission"],"updatedAt": string,"json_xe": Json | null
                  }
                  ComputedFields: "json_xe"
                  Insert: {
                    "createdAt"?: string,"id"?: number,"isActive"?: boolean,"licenseClassCode": string,"note"?: string | null,"plate": string,"transmission": Database["public"]['Enums']["Transmission"],"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"id"?: number,"isActive"?: boolean,"licenseClassCode"?: string,"note"?: string | null,"plate"?: string,"transmission"?: Database["public"]['Enums']["Transmission"],"updatedAt"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicles_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "vehicles_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                }
          }
          Views: {
            "cong_khai_categories": {
                  Row: {
                    "id": number,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                           "id"?: number | null,"name"?: string | null,"slug"?: string | null
                         }
                        Update: {
                           "id"?: number | null,"name"?: string | null,"slug"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"cong_khai_courses": {
                  Row: {
                    "description": string,"id": number,"licenseClassCode": string,"transmission": Database["public"]['Enums']["Transmission"],"tuition": number
                  }
                  ComputedFields: never
                  Insert: {
                           "description"?: string | null,"id"?: number | null,"licenseClassCode"?: string | null,"transmission"?: Database["public"]['Enums']["Transmission"] | null,"tuition"?: number | null
                         }
                        Update: {
                           "description"?: string | null,"id"?: number | null,"licenseClassCode"?: string | null,"transmission"?: Database["public"]['Enums']["Transmission"] | null,"tuition"?: number | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "courses_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "courses_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"cong_khai_dat_requirements": {
                  Row: {
                    "licenseClassCode": string,"minHours": number,"minKm": number,"requiresNight": boolean,"transmission": Database["public"]['Enums']["Transmission"]
                  }
                  ComputedFields: never
                  Insert: {
                           "licenseClassCode"?: string | null,"minHours"?: number | null,"minKm"?: number | null,"requiresNight"?: boolean | null,"transmission"?: Database["public"]['Enums']["Transmission"] | null
                         }
                        Update: {
                           "licenseClassCode"?: string | null,"minHours"?: number | null,"minKm"?: number | null,"requiresNight"?: boolean | null,"transmission"?: Database["public"]['Enums']["Transmission"] | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "dat_requirements_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "dat_requirements_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"cong_khai_faqs": {
                  Row: {
                    "answer": string,"group": string,"id": number,"order": number,"question": string
                  }
                  ComputedFields: never
                  Insert: {
                           "answer"?: string | null,"group"?: string | null,"id"?: number | null,"order"?: number | null,"question"?: string | null
                         }
                        Update: {
                           "answer"?: string | null,"group"?: string | null,"id"?: number | null,"order"?: number | null,"question"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"cong_khai_fee_installments": {
                  Row: {
                    "amount": number,"courseId": number,"dueNote": string,"id": number,"order": number
                  }
                  ComputedFields: never
                  Insert: {
                           "amount"?: number | null,"courseId"?: number | null,"dueNote"?: string | null,"id"?: number | null,"order"?: number | null
                         }
                        Update: {
                           "amount"?: number | null,"courseId"?: number | null,"dueNote"?: string | null,"id"?: number | null,"order"?: number | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "fee_installments_courseId_fkey"
      columns: ["courseId"]
isOneToOne: false
      referencedRelation: "cong_khai_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_installments_courseId_fkey"
      columns: ["courseId"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"cong_khai_intakes": {
                  Row: {
                    "id": number,"licenseClassCode": string,"startDate": string
                  }
                  ComputedFields: never
                  Insert: {
                           "id"?: number | null,"licenseClassCode"?: string | null,"startDate"?: string | null
                         }
                        Update: {
                           "id"?: number | null,"licenseClassCode"?: string | null,"startDate"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "intakes_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "cong_khai_license_classes"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "intakes_licenseClassCode_fkey"
      columns: ["licenseClassCode"]
isOneToOne: false
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"cong_khai_license_classes": {
                  Row: {
                    "code": string,"createdAt": string,"minAge": number,"name": string,"trainingHoursAuto": number,"trainingHoursManual": number,"trainingKm": number,"updatedAt": string,"validityYears": number,"vehicles": string
                  }
                  ComputedFields: never
                  Insert: {
                           "code"?: string | null,"createdAt"?: string | null,"minAge"?: number | null,"name"?: string | null,"trainingHoursAuto"?: number | null,"trainingHoursManual"?: number | null,"trainingKm"?: number | null,"updatedAt"?: string | null,"validityYears"?: number | null,"vehicles"?: string | null
                         }
                        Update: {
                           "code"?: string | null,"createdAt"?: string | null,"minAge"?: number | null,"name"?: string | null,"trainingHoursAuto"?: number | null,"trainingHoursManual"?: number | null,"trainingKm"?: number | null,"updatedAt"?: string | null,"validityYears"?: number | null,"vehicles"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"cong_khai_posts": {
                  Row: {
                    "categoryId": number,"content": string,"id": number,"imageUrl": string | null,"publishedAt": string | null,"slug": string,"summary": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                           "categoryId"?: number | null,"content"?: string | null,"id"?: number | null,"imageUrl"?: string | null,"publishedAt"?: string | null,"slug"?: string | null,"summary"?: string | null,"title"?: string | null
                         }
                        Update: {
                           "categoryId"?: number | null,"content"?: string | null,"id"?: number | null,"imageUrl"?: string | null,"publishedAt"?: string | null,"slug"?: string | null,"summary"?: string | null,"title"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "posts_categoryId_fkey"
      columns: ["categoryId"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_categoryId_fkey"
      columns: ["categoryId"]
isOneToOne: false
      referencedRelation: "cong_khai_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"cong_khai_settings": {
                  Row: {
                    "key": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                           "key"?: string | null,"value"?: string | null
                         }
                        Update: {
                           "key"?: string | null,"value"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "is_active": boolean,"legacy_user_id": number,"role": Database["public"]['Enums']["Role"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "is_active"?: boolean | null,"legacy_user_id"?: number | null,"role"?: Database["public"]['Enums']["Role"] | null,"user_id"?: string | null
                         }
                        Update: {
                           "is_active"?: boolean | null,"legacy_user_id"?: number | null,"role"?: Database["public"]['Enums']["Role"] | null,"user_id"?: string | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "auth_me":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"auth_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"auth_teacher_id":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"auth_user_id":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"b64url":
{ Args: { "b": string }; Returns: string
                           },
"bat_dau_thi":
{ Args: { "p_enrollment": number,"p_paper"?: number }; Returns: Json
                           },
"bat_dau_thi_thu":
{ Args: { "p_code": string,"p_paper"?: number }; Returns: Json
                           },
"bc_quan_tri":
{ Args: { "p_months": number }; Returns: Json
                           },
"bc_tong_quan":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"chay_nhac_nho":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"cms_doc":
{ Args: { "p_id"?: number,"p_loai": string }; Returns: Json
                           },
"cms_luu":
{ Args: { "p": Json,"p_id": number,"p_loai": string }; Returns: Json
                           },
"cms_luu_cai_dat":
{ Args: { "p": Json }; Returns: Json
                           },
"cms_luu_moc_dat":
{ Args: { "p": Json,"p_code": string,"p_transmission": string }; Returns: Json
                           },
"cms_xoa":
{ Args: { "p_id": number,"p_loai": string }; Returns: undefined
                           },
"cong_khai_bai_viet":
{ Args: { "p_q"?: string,"p_slug"?: string }; Returns: Json
                           },
"cong_khai_faqs_json":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cong_khai_khai_giang":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cong_khai_khoa_hoc":
{ Args: { "p_code"?: string }; Returns: Json
                           },
"cong_khai_site_info":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cong_khai_tra_cuu":
{ Args: { "p_code": string,"p_phone": string }; Returns: Json
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"da_kich_hoat":
{ Args: { "user_id": number }; Returns: boolean
                           },
"dat_hieu_chinh":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"dat_kiem_gia_tri":
{ Args: { "s": Omit<Database["public"]['Tables']["dat_sessions"]['Row'], Database["public"]['Tables']["dat_sessions"]['ComputedFields']> }; Returns: undefined
                           },
"dat_lich_su_nhap":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"dat_nguon":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"dat_nguon_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"dat_nhap_tay":
{ Args: { "p": Json }; Returns: Json
                           },
"dat_phien":
{ Args: { "p_enrollment": number,"p_source": string,"p_verification": string }; Returns: Json
                           },
"dat_thiet_bi":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"dat_thiet_bi_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"dat_tien_do":
{ Args: { "p_id"?: number }; Returns: Json
                           },
"dat_tien_do_cua":
{ Args: { "e": Omit<Database["public"]['Tables']["enrollments"]['Row'], Database["public"]['Tables']["enrollments"]['ComputedFields']> }; Returns: Json
                           },
"dat_xoa":
{ Args: { "p_id": number,"p_loai": string }; Returns: undefined
                           },
"dau_thang":
{ Args: { "p_back": number }; Returns: string
                           },
"dieu_kien_du_thi":
{ Args: { "x": Omit<Database["public"]['Tables']["exam_registrations"]['Row'], Database["public"]['Tables']["exam_registrations"]['ComputedFields']> }; Returns: Json
                           },
"doc_gio_vn":
{ Args: { "t": string }; Returns: string
                           },
"dot_danh_sach":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"dot_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"ghi_danh_cua_buoi":
{ Args: { "session_id": number }; Returns: number
                           },
"ghi_danh_cua_lich":
{ Args: { "schedule_id": number }; Returns: number
                           },
"ghi_danh_cua_luot_thi":
{ Args: { "attempt_id": number }; Returns: number
                           },
"ghi_danh_da_kich_hoat":
{ Args: { "enrollment_id": number }; Returns: boolean
                           },
"ghi_danh_xem":
{ Args: { "p_id"?: number }; Returns: Json
                           },
"ghi_nhan_da_tra":
{ Args: { "p_du_lieu_goc": Json,"p_nguon": string,"p_order_code": number,"p_so_tien_nhan": number,"p_tham_chieu": string,"p_thoi_gian": string }; Returns: string
                           },
"ghi_nhat_ky":
{ Args: { "p_action": string,"p_after"?: Json,"p_entity": string,"p_entity_id": string }; Returns: undefined
                           },
"giao_vien_ban":
{ Args: { "p_end": string,"p_start": string,"p_teacher": number }; Returns: Json
                           },
"gio_vn":
{ Args: { "t": string }; Returns: string
                           },
"gv_danh_sach":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"gv_hoc_vien":
{ Args: { "p_id"?: number }; Returns: Json
                           },
"gv_tom_tat_hoc_vien":
{ Args: { "e": Omit<Database["public"]['Tables']["enrollments"]['Row'], Database["public"]['Tables']["enrollments"]['ComputedFields']> }; Returns: Json
                           },
"ho_so_chi_tiet":
{ Args: { "p_id": number }; Returns: Json
                           },
"ho_so_chuyen":
{ Args: { "p_cu": Database["public"]['Enums']["RegistrationStatus"],"p_id": number,"p_moi": Database["public"]['Enums']["RegistrationStatus"],"p_note": string }; Returns: undefined
                           },
"ho_so_chuyen_trang_thai":
{ Args: { "p_id": number,"p_note"?: string,"p_status": Database["public"]['Enums']["RegistrationStatus"] }; Returns: undefined
                           },
"ho_so_da_kich_hoat":
{ Args: { "reg_id": number }; Returns: boolean
                           },
"ho_so_danh_sach":
{ Args: { "p_callback_due"?: boolean,"p_lead"?: string,"p_status"?: string }; Returns: Json
                           },
"ho_so_duyet_giay_to":
{ Args: { "p_note"?: string,"p_reg": number,"p_status": Database["public"]['Enums']["DocumentStatus"],"p_type": Database["public"]['Enums']["DocumentType"] }; Returns: undefined
                           },
"ho_so_ghi_danh":
{ Args: { "p_class_id": number,"p_id": number }; Returns: undefined
                           },
"ho_so_giay_to":
{ Args: { "p_reg": number }; Returns: Json
                           },
"ho_so_nguon_khach":
{ Args: { "p_id": number,"p_patch": Json }; Returns: undefined
                           },
"ho_so_them_ghi_chu":
{ Args: { "p_id": number,"p_note": string }; Returns: undefined
                           },
"ho_so_trang_thai_tiep":
{ Args: { "p_role": string,"p_status": Database["public"]['Enums']["RegistrationStatus"] }; Returns: (string)[]
                           },
"hoc_vien_hoat_dong":
{ Args: { "enrollment_id": number }; Returns: boolean
                           },
"hom_nay_vn":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"huy_phieu_thu":
{ Args: { "p_id": number,"p_reason": string }; Returns: Json
                           },
"hv_bai_hoc":
{ Args: { "p_enrollment"?: number,"p_id": number }; Returns: Json
                           },
"hv_cau_sai":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"hv_danh_dau_giay_to":
{ Args: { "p_reg": number,"p_submitted": boolean,"p_type": Database["public"]['Enums']["DocumentType"] }; Returns: undefined
                           },
"hv_danh_muc":
{ Args: { "p_code": string }; Returns: Json
                           },
"hv_ghi_danh_cua":
{ Args: { "p_class": string,"p_enrollment": number,"u": number }; Returns: number
                           },
"hv_giay_to":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"hv_hoan_thanh_bai":
{ Args: { "p_enrollment": number,"p_id": number }; Returns: Json
                           },
"hv_ly_thuyet":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"hv_tong_quan":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"iso":
{ Args: { "t": string }; Returns: string
                           },
"json_bai_viet_qt":
{ Args: { "p": Omit<Database["public"]['Tables']["posts"]['Row'], Database["public"]['Tables']["posts"]['ComputedFields']> }; Returns: Json
                           },
"json_buoi_ly_thuyet":
{ Args: { "t": Omit<Database["public"]['Tables']["theory_schedules"]['Row'], Database["public"]['Tables']["theory_schedules"]['ComputedFields']> }; Returns: Json
                           },
"json_buoi_thuc_hanh":
{ Args: { "s": Omit<Database["public"]['Tables']["practice_sessions"]['Row'], Database["public"]['Tables']["practice_sessions"]['ComputedFields']> }; Returns: Json
                           },
"json_cau_hinh_thi":
{ Args: { "c": Omit<Database["public"]['Tables']["exam_configs"]['Row'], Database["public"]['Tables']["exam_configs"]['ComputedFields']> }; Returns: Json
                           },
"json_cau_hoi_qt":
{ Args: { "q": Omit<Database["public"]['Tables']["questions"]['Row'], Database["public"]['Tables']["questions"]['ComputedFields']> }; Returns: Json
                           },
"json_dang_ky_thi":
{ Args: { "x": Omit<Database["public"]['Tables']["exam_registrations"]['Row'], Database["public"]['Tables']["exam_registrations"]['ComputedFields']> }; Returns: Json
                           },
"json_dat_them":
{ Args: { "b": Omit<Database["public"]['Tables']["extra_practice_bookings"]['Row'], Database["public"]['Tables']["extra_practice_bookings"]['ComputedFields']> }; Returns: Json
                           },
"json_giao_vien":
{ Args: { "p_id": number }; Returns: Json
                           },
"json_khoa_cua_ho_so":
{ Args: { "p_reg": number }; Returns: Json
                           },
"json_ky_thi":
{ Args: { "s": Omit<Database["public"]['Tables']["exam_sessions"]['Row'], Database["public"]['Tables']["exam_sessions"]['ComputedFields']> }; Returns: Json
                           },
"json_lich_ranh":
{ Args: { "a": Omit<Database["public"]['Tables']["teacher_availabilities"]['Row'], Database["public"]['Tables']["teacher_availabilities"]['ComputedFields']> }; Returns: Json
                           },
"json_lich_thuc_hanh":
{ Args: { "l": Omit<Database["public"]['Tables']["practice_schedules"]['Row'], Database["public"]['Tables']["practice_schedules"]['ComputedFields']> }; Returns: Json
                           },
"json_phi":
{ Args: { "f": Omit<Database["public"]['Tables']["incidental_fees"]['Row'], Database["public"]['Tables']["incidental_fees"]['ComputedFields']> }; Returns: Json
                           },
"json_xe":
{ Args: { "v": Omit<Database["public"]['Tables']["vehicles"]['Row'], Database["public"]['Tables']["vehicles"]['ComputedFields']> }; Returns: Json
                           },
"kiem_lich_thuc_hanh":
{ Args: { "l": Omit<Database["public"]['Tables']["practice_schedules"]['Row'], Database["public"]['Tables']["practice_schedules"]['ComputedFields']> }; Returns: undefined
                           },
"kiem_tra_cong_dang_nhap":
{ Args: { "cong": string }; Returns: string
                           },
"kt_chi_tiet":
{ Args: { "p_id": number }; Returns: Json
                           },
"kt_cua_toi":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"kt_danh_sach":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"kt_duyet":
{ Args: { "p_approve": boolean,"p_id": number }; Returns: Json
                           },
"kt_go":
{ Args: { "p_id": number }; Returns: undefined
                           },
"kt_ket_qua":
{ Args: { "p_id": number,"p_note": string,"p_result": string }; Returns: Json
                           },
"kt_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"kt_mo_phong":
{ Args: { "p_id": number,"p_score": number }; Returns: Json
                           },
"kt_san_sang":
{ Args: { "p_comment": string,"p_id": number,"p_ready": boolean }; Returns: Json
                           },
"kt_them":
{ Args: { "p_enrollment": number,"p_session": number }; Returns: Json
                           },
"ky_thi_thu":
{ Args: { "p_payload": string }; Returns: string
                           },
"la_chu_ghi_danh":
{ Args: { "enrollment_id": number }; Returns: boolean
                           },
"la_giao_vien_cua":
{ Args: { "enrollment_id": number }; Returns: boolean
                           },
"la_giao_vien_cua_ho_so":
{ Args: { "registration_id": number }; Returns: boolean
                           },
"la_giao_vien_cua_toi":
{ Args: { "teacher_id": number }; Returns: boolean
                           },
"la_hoc_vien_cua":
{ Args: { "registration_id": number }; Returns: boolean
                           },
"lich_cua_giao_vien":
{ Args: { "p_id": number }; Returns: {
              "confirmedAt": string | null,
"content": string | null,
"createdAt": string,
"createdById": number,
"endsAt": string,
"enrollmentId": number,
"id": number,
"startsAt": string,
"status": Database["public"]['Enums']["ScheduleStatus"],
"teacherId": number,
"updatedAt": string,
"vehicleId": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "practice_schedules"
        isOneToOne: true
        isSetofReturn: false
      } },
"lich_ranh_danh_sach":
{ Args: { "p_admin": boolean,"p_from": string,"p_teacher": number,"p_to": string }; Returns: Json
                           },
"lich_ranh_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"lich_ranh_xoa":
{ Args: { "p_id": number }; Returns: undefined
                           },
"loi":
{ Args: { "p_code"?: string,"p_message": string }; Returns: undefined
                           },
"lop_danh_sach":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"lop_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"lop_xoa":
{ Args: { "p_id": number }; Returns: undefined
                           },
"lt_danh_sach":
{ Args: { "p_class"?: number,"p_from"?: string,"p_teacher"?: number,"p_to"?: string }; Returns: Json
                           },
"lt_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"nhac_mot":
{ Args: { "p_body": string,"p_target": number,"p_title": string,"p_type": Database["public"]['Enums']["ReminderType"],"p_user": number }; Returns: number
                           },
"nhac_nho_canh_bao":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"nhac_nho_chay_ngay":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"nhat_ky_bo_loc":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"nhat_ky_danh_sach":
{ Args: { "p_action"?: string,"p_actor"?: number,"p_from"?: string,"p_page"?: number,"p_to"?: string }; Returns: Json
                           },
"nop_bai":
{ Args: { "p_answers": Json,"p_id": number }; Returns: Json
                           },
"nop_thi_thu":
{ Args: { "p_answers": Json,"p_token": string }; Returns: Json
                           },
"on_tap_cau_hoi":
{ Args: { "p_code": string,"p_critical"?: boolean,"p_module"?: number }; Returns: Json
                           },
"on_tap_kiem_tra":
{ Args: { "p_answer": number,"p_question": number }; Returns: Json
                           },
"on_tap_tim":
{ Args: { "p_code"?: string,"p_q"?: string,"p_sort"?: string }; Returns: Json
                           },
"payos_chuan_bi_lien_ket":
{ Args: { "p_option": string,"p_reg": number }; Returns: Json
                           },
"payos_hoan_tat_lien_ket":
{ Args: { "p_actor"?: number,"p_order": number,"p_url": string }; Returns: undefined
                           },
"payos_huy_dong_cho":
{ Args: { "p_order": number }; Returns: undefined
                           },
"payos_quyen_doi_soat":
{ Args: { "p_order": number }; Returns: Json
                           },
"phan_cong":
{ Args: { "p_enrollment": number,"p_reason": string,"p_teacher": number }; Returns: Json
                           },
"phan_cong_danh_sach":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"phan_cong_ket_thuc":
{ Args: { "p_enrollment": number,"p_reason": string }; Returns: undefined
                           },
"phi_chot":
{ Args: { "p_id": number,"p_thu": boolean }; Returns: undefined
                           },
"phi_cua_toi":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"phi_danh_sach":
{ Args: { "p_reg"?: number,"p_status"?: string }; Returns: Json
                           },
"phi_tao":
{ Args: { "p": Json }; Returns: Json
                           },
"qt_bo_de_bat_tat":
{ Args: { "p_active": boolean,"p_id": number }; Returns: undefined
                           },
"qt_bo_de_them":
{ Args: { "p_config": number }; Returns: Json
                           },
"qt_cau_hinh_thi":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"qt_cau_hinh_thi_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"qt_cau_hoi":
{ Args: { "p_code"?: string,"p_critical"?: boolean,"p_module"?: number,"p_page"?: number,"p_q"?: string }; Returns: Json
                           },
"qt_cau_hoi_bat_tat":
{ Args: { "p_active": boolean,"p_id": number }; Returns: undefined
                           },
"qt_cau_hoi_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"qt_chuong":
{ Args: { "p_id"?: number }; Returns: Json
                           },
"qt_hoc_lieu_luu":
{ Args: { "p": Json,"p_cha": number,"p_id": number,"p_loai": string }; Returns: Json
                           },
"qt_ket_qua_thi":
{ Args: { "p_code"?: string,"p_page"?: number,"p_passed"?: boolean }; Returns: Json
                           },
"qt_ket_qua_thi_chi_tiet":
{ Args: { "p_id": number }; Returns: Json
                           },
"qt_nhap_cau_hoi":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"qt_tai_lieu_xoa":
{ Args: { "p_id": number }; Returns: undefined
                           },
"reminders_cron":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"sua_hoc_phi":
{ Args: { "p_id": number,"p_installments": Json,"p_tuition": number }; Returns: Json
                           },
"tao_ho_so_nguoi_dung":
{ Args: { "auth_id": string,"p_email": string,"p_name": string,"p_role": Database["public"]['Enums']["Role"] }; Returns: {
              "authId": string | null,
"createdAt": string,
"email": string,
"id": number,
"isActive": boolean,
"name": string,
"passwordHash": string | null,
"role": Database["public"]['Enums']["Role"],
"updatedAt": string
            }
                          SetofOptions: {
        from: "*"
        to: "users"
        isOneToOne: true
        isSetofReturn: false
      } },
"tap_them_danh_sach":
{ Args: { "p_admin": boolean,"p_status"?: string }; Returns: Json
                           },
"tap_them_dat":
{ Args: { "p": Json }; Returns: Json
                           },
"tap_them_duyet":
{ Args: { "p_id": number,"p_note": string,"p_status": string,"p_vehicle": number }; Returns: Json
                           },
"tap_them_huy":
{ Args: { "p_id": number }; Returns: undefined
                           },
"tb_chua_doc":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"tb_cua_toi":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"tb_da_doc":
{ Args: { "p_id"?: number }; Returns: undefined
                           },
"tb_da_gui":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"tb_doi_tuong":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"tb_gui":
{ Args: { "p": Json }; Returns: Json
                           },
"teacher_nhap_dat":
{ Args: { "p": Json }; Returns: Json
                           },
"ten_nguoi_dung":
{ Args: { "p_id": number }; Returns: Json
                           },
"th_danh_sach":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"th_ghi_nhan":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"th_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"th_xac_nhan":
{ Args: { "p_id": number }; Returns: Json
                           },
"thanh_toan_bien_nhan":
{ Args: { "p_id": number }; Returns: Json
                           },
"thanh_toan_cong_no":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"thanh_toan_cua_toi":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"thanh_toan_danh_sach":
{ Args: { "p_channel"?: string,"p_from"?: string,"p_status"?: string,"p_to"?: string }; Returns: Json
                           },
"thanh_toan_duoc_xem":
{ Args: { "p_reg": number }; Returns: boolean
                           },
"thanh_toan_goi_phi":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"thanh_toan_ho_so":
{ Args: { "p_reg": number }; Returns: Json
                           },
"thanh_toan_ke_hoach":
{ Args: { "p_reg": number }; Returns: (number)[]
                           },
"thanh_toan_tinh_tien":
{ Args: { "p_amount"?: number,"p_option": string,"p_reg": number }; Returns: Record<string, unknown>
                           },
"thanh_toan_tom_tat":
{ Args: { "p_reg": number }; Returns: Json
                           },
"thanh_toan_trang_thai":
{ Args: { "p_order": number }; Returns: Json
                           },
"thi_cau_hinh_hien_hanh":
{ Args: { "p_code": string }; Returns: Json
                           },
"thi_cau_hoi_lam_bai":
{ Args: { "p_ids": (number)[] }; Returns: Json
                           },
"thi_dong_luot":
{ Args: { "a": Omit<Database["public"]['Tables']["exam_attempts"]['Row'], Database["public"]['Tables']["exam_attempts"]['ComputedFields']> }; Returns: Json
                           },
"thi_lich_su":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"thi_rut_cau_hoi":
{ Args: { "p_config": Json,"p_paper": number }; Returns: (number)[]
                           },
"thi_tong_quan":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"thi_xem_lai":
{ Args: { "p_pass": number,"p_picked": Json }; Returns: Json
                           },
"thi_xem_luot":
{ Args: { "p_id": number }; Returns: Json
                           },
"thong_bao_cua_toi":
{ Args: { "notification_id": number }; Returns: boolean
                           },
"thu_hoi_phien":
{ Args: { "auth_id": string }; Returns: undefined
                           },
"thu_quay":
{ Args: { "p_amount": number,"p_method": string,"p_note"?: string,"p_option": string,"p_paid_date"?: string,"p_receipt"?: string,"p_reg": number }; Returns: Json
                           },
"trang_thai_kich_hoat":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"trong_pham_vi":
{ Args: { "e": Omit<Database["public"]['Tables']["enrollments"]['Row'], Database["public"]['Tables']["enrollments"]['ComputedFields']> }; Returns: boolean
                           },
"tu_van_danh_sach":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"tu_van_dat_xu_ly":
{ Args: { "p_handled": boolean,"p_id": number }; Returns: undefined
                           },
"xe_danh_sach":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"xe_luu":
{ Args: { "p": Json,"p_id": number }; Returns: Json
                           },
"xe_xoa":
{ Args: { "p_id": number }; Returns: undefined
                           },
"xem_cccd_ma_hoa":
{ Args: { "reg_id": number }; Returns: string
                           },
"xem_ngay_sinh":
{ Args: { "reg_id": number }; Returns: string
                           },
"yeu_cau_da_kich_hoat":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"yeu_cau_gv_danh_sach":
{ Args: { "p_admin": boolean }; Returns: Json
                           },
"yeu_cau_gv_duyet":
{ Args: { "p_approve": boolean,"p_id": number,"p_note": string }; Returns: undefined
                           },
"yeu_cau_gv_tao":
{ Args: { "p_content": string,"p_enrollment": number,"p_type": string }; Returns: Json
                           },
"yeu_cau_vai_tro":
{ Args: { "p_roles": (string)[] }; Returns: number
                           }
          }
          Enums: {
            "Attendance": "PRESENT"|"ABSENT"|"EXCUSED","AvailabilityType": "AVAILABLE"|"BUSY"|"LEAVE","BookingStatus": "PENDING"|"APPROVED"|"REJECTED"|"CANCELLED","DatImportStatus": "PENDING"|"COMPLETED"|"PARTIAL"|"FAILED","DatSource": "API"|"FILE"|"MANUAL","DatVerification": "UNVERIFIED"|"VERIFIED"|"REJECTED","DocumentStatus": "MISSING"|"SUBMITTED"|"VERIFIED","DocumentType": "HEALTH_CERT"|"PHOTO_3X4"|"NATIONAL_ID_COPY","EmailStatus": "SKIPPED"|"PENDING"|"SENT"|"FAILED","ExamKind": "GRADUATION"|"LICENSING","ExamRegStatus": "PENDING"|"APPROVED"|"REJECTED","ExamResult": "PASSED"|"RETAKE","FeeStatus": "UNPAID"|"PAID"|"CANCELLED","FeeType": "EXTRA_PRACTICE"|"EXAM_RETAKE"|"HEALTH_CHECK"|"OTHER","IntakeStatus": "OPEN"|"CLOSED"|"CANCELLED","LeadSource": "WEB"|"ZALO"|"FACEBOOK"|"REFERRAL"|"OTHER","PaymentChannel": "PAYOS"|"CASH","PaymentStatus": "PENDING"|"PAID"|"CANCELLED"|"EXPIRED","RegistrationStatus": "NEW"|"CONSULTED"|"DOCUMENTS_RECEIVED"|"ASSIGNED"|"STUDYING"|"EXAMINING"|"LICENSED"|"CANCELLED"|"DOCUMENTS_PENDING"|"APPROVED"|"REJECTED","ReminderType": "SCHEDULE_UPCOMING"|"TUITION_50_DUE_10D"|"TUITION_50_DUE_3D","ResourceType": "PDF"|"VIDEO"|"IMAGE"|"LINK","Role": "ADMIN"|"CONSULTANT"|"ACCOUNTANT"|"TEACHER"|"STUDENT","ScheduleStatus": "SCHEDULED"|"CONFIRMED"|"CANCELLED","SkillResult": "NEEDS_PRACTICE"|"ACHIEVED","TeacherRequestStatus": "PENDING"|"APPROVED"|"REJECTED","TeacherRequestType": "CHANGE_ASSIGNMENT"|"DATA_CORRECTION","TrainingStatus": "STUDYING"|"SUSPENDED"|"COMPLETED"|"EXAMINING"|"LICENSED"|"DROPPED","Transmission": "MANUAL"|"AUTO"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "Attendance": ["PRESENT", "ABSENT", "EXCUSED"],"AvailabilityType": ["AVAILABLE", "BUSY", "LEAVE"],"BookingStatus": ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],"DatImportStatus": ["PENDING", "COMPLETED", "PARTIAL", "FAILED"],"DatSource": ["API", "FILE", "MANUAL"],"DatVerification": ["UNVERIFIED", "VERIFIED", "REJECTED"],"DocumentStatus": ["MISSING", "SUBMITTED", "VERIFIED"],"DocumentType": ["HEALTH_CERT", "PHOTO_3X4", "NATIONAL_ID_COPY"],"EmailStatus": ["SKIPPED", "PENDING", "SENT", "FAILED"],"ExamKind": ["GRADUATION", "LICENSING"],"ExamRegStatus": ["PENDING", "APPROVED", "REJECTED"],"ExamResult": ["PASSED", "RETAKE"],"FeeStatus": ["UNPAID", "PAID", "CANCELLED"],"FeeType": ["EXTRA_PRACTICE", "EXAM_RETAKE", "HEALTH_CHECK", "OTHER"],"IntakeStatus": ["OPEN", "CLOSED", "CANCELLED"],"LeadSource": ["WEB", "ZALO", "FACEBOOK", "REFERRAL", "OTHER"],"PaymentChannel": ["PAYOS", "CASH"],"PaymentStatus": ["PENDING", "PAID", "CANCELLED", "EXPIRED"],"RegistrationStatus": ["NEW", "CONSULTED", "DOCUMENTS_RECEIVED", "ASSIGNED", "STUDYING", "EXAMINING", "LICENSED", "CANCELLED", "DOCUMENTS_PENDING", "APPROVED", "REJECTED"],"ReminderType": ["SCHEDULE_UPCOMING", "TUITION_50_DUE_10D", "TUITION_50_DUE_3D"],"ResourceType": ["PDF", "VIDEO", "IMAGE", "LINK"],"Role": ["ADMIN", "CONSULTANT", "ACCOUNTANT", "TEACHER", "STUDENT"],"ScheduleStatus": ["SCHEDULED", "CONFIRMED", "CANCELLED"],"SkillResult": ["NEEDS_PRACTICE", "ACHIEVED"],"TeacherRequestStatus": ["PENDING", "APPROVED", "REJECTED"],"TeacherRequestType": ["CHANGE_ASSIGNMENT", "DATA_CORRECTION"],"TrainingStatus": ["STUDYING", "SUSPENDED", "COMPLETED", "EXAMINING", "LICENSED", "DROPPED"],"Transmission": ["MANUAL", "AUTO"]
          }
        }
} as const
