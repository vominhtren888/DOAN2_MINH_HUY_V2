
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
      referencedRelation: "intakes"
      referencedColumns: ["id"]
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
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                },"dat_sessions": {
                  Row: {
                    "createdAt": string,"deviceId": number | null,"distanceMeters": number,"durationSeconds": number,"endedAt": string,"enrollmentId": number,"id": number,"nightSeconds": number | null,"practiceSessionId": number | null,"rawRecordId": number,"source": Database["public"]['Enums']["DatSource"],"startedAt": string,"teacherId": number | null,"updatedAt": string,"vehicleId": number | null,"verification": Database["public"]['Enums']["DatVerification"],"verifiedAt": string | null,"verifiedById": number | null
                  }
                  ComputedFields: never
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
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"enrollments": {
                  Row: {
                    "classId": number | null,"createdAt": string,"endedAt": string | null,"enrolledAt": string,"id": number,"registrationId": number,"status": Database["public"]['Enums']["TrainingStatus"],"studentId": number,"updatedAt": string
                  }
                  ComputedFields: never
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
                    "correctCount": number | null,"createdAt": string,"enrollmentId": number,"examConfigId": number,"failedCritical": boolean | null,"id": number,"paperId": number | null,"passed": boolean | null,"startedAt": string,"submittedAt": string | null,"updatedAt": string
                  }
                  ComputedFields: never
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
                    "createdAt": string,"criticalCount": number,"durationMinutes": number,"effectiveFrom": string,"id": number,"licenseClassCode": string,"passScore": number,"questionCount": number,"updatedAt": string
                  }
                  ComputedFields: never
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
                    "approvedAt": string | null,"approvedById": number | null,"createdAt": string,"eligibilitySnapshot": Json | null,"enrollmentId": number,"id": number,"result": Database["public"]['Enums']["ExamResult"] | null,"resultNote": string | null,"resultRecordedById": number | null,"sessionId": number,"simulationScore": number | null,"status": Database["public"]['Enums']["ExamRegStatus"],"teacherComment": string | null,"teacherConfirmedAt": string | null,"teacherConfirmedById": number | null,"teacherReadinessConfirmed": boolean,"updatedAt": string
                  }
                  ComputedFields: never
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
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_sessions": {
                  Row: {
                    "createdAt": string,"createdById": number,"examDate": string,"id": number,"kind": Database["public"]['Enums']["ExamKind"],"licenseClassCode": string,"location": string | null,"note": string | null,"tuitionDueDate": string,"updatedAt": string
                  }
                  ComputedFields: never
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
      referencedRelation: "users"
      referencedColumns: ["id"]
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
                    "amount": number,"createdAt": string,"endsAt": string,"enrollmentId": number,"feeId": number | null,"hourlyRate": number,"hours": number,"id": number,"reviewedAt": string | null,"reviewedById": number | null,"reviewNote": string | null,"scheduleId": number | null,"startsAt": string,"status": Database["public"]['Enums']["BookingStatus"],"studentNote": string | null,"teacherId": number | null,"updatedAt": string,"vehicleId": number | null
                  }
                  ComputedFields: never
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
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"incidental_fees": {
                  Row: {
                    "amount": number,"createdAt": string,"createdById": number,"description": string | null,"id": number,"paidAt": string | null,"recordedById": number | null,"registrationId": number,"status": Database["public"]['Enums']["FeeStatus"],"type": Database["public"]['Enums']["FeeType"],"updatedAt": string
                  }
                  ComputedFields: never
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
      referencedRelation: "users"
      referencedColumns: ["id"]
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
                    "categoryId": number,"content": string,"createdAt": string,"id": number,"imageUrl": string | null,"publishedAt": string | null,"slug": string,"summary": string,"title": string,"updatedAt": string
                  }
                  ComputedFields: never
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
                    "confirmedAt": string | null,"content": string | null,"createdAt": string,"createdById": number,"endsAt": string,"enrollmentId": number,"id": number,"startsAt": string,"status": Database["public"]['Enums']["ScheduleStatus"],"teacherId": number,"updatedAt": string,"vehicleId": number | null
                  }
                  ComputedFields: never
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
                    "attendance": Database["public"]['Enums']["Attendance"],"comment": string | null,"content": string | null,"createdAt": string,"endedAt": string | null,"id": number,"recordedById": number,"scheduleId": number,"startedAt": string | null,"updatedAt": string,"vehicleId": number | null,"visibleToStudent": boolean
                  }
                  ComputedFields: never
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
                    "content": string,"createdAt": string,"explanation": string | null,"id": number,"imageUrl": string | null,"isActive": boolean,"isCritical": boolean,"moduleId": number | null,"updatedAt": string
                  }
                  ComputedFields: never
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
      referencedRelation: "courses"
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
                    "createdAt": string,"endsAt": string,"id": number,"note": string | null,"startsAt": string,"teacherId": number,"type": Database["public"]['Enums']["AvailabilityType"],"updatedAt": string
                  }
                  ComputedFields: never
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
      referencedRelation: "users"
      referencedColumns: ["id"]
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
                    "classId": number,"content": string | null,"createdAt": string,"createdById": number,"endsAt": string,"id": number,"meetingUrl": string | null,"room": string | null,"startsAt": string,"status": Database["public"]['Enums']["ScheduleStatus"],"teacherId": number,"updatedAt": string
                  }
                  ComputedFields: never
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
                    "createdAt": string,"email": string,"id": number,"isActive": boolean,"name": string,"passwordHash": string,"role": Database["public"]['Enums']["Role"],"updatedAt": string
                  }
                  ComputedFields: never
                  Insert: {
                    "createdAt"?: string,"email": string,"id"?: number,"isActive"?: boolean,"name": string,"passwordHash": string,"role": Database["public"]['Enums']["Role"],"updatedAt"?: string
                  }
                  Update: {
                    "createdAt"?: string,"email"?: string,"id"?: number,"isActive"?: boolean,"name"?: string,"passwordHash"?: string,"role"?: Database["public"]['Enums']["Role"],"updatedAt"?: string
                  }
                  Relationships: [
                    
                  ]
                },"vehicles": {
                  Row: {
                    "createdAt": string,"id": number,"isActive": boolean,"licenseClassCode": string,"note": string | null,"plate": string,"transmission": Database["public"]['Enums']["Transmission"],"updatedAt": string
                  }
                  ComputedFields: never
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
      referencedRelation: "license_classes"
      referencedColumns: ["code"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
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
