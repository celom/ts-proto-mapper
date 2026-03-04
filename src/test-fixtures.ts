/**
 * Test fixtures for mapper tests.
 *
 * Provides proto message schemas and enum types that would normally
 * come from generated protobuf code.
 */

import type { Message } from '@bufbuild/protobuf';
import { fileDesc, messageDesc } from '@bufbuild/protobuf/codegenv2';
import { file_google_protobuf_timestamp } from '@bufbuild/protobuf/wkt';
import type { Timestamp } from '@bufbuild/protobuf/wkt';

/**
 * Base64-encoded FileDescriptorProto for:
 *
 * message Profile {
 *   string account_id = 1;
 *   string first_name = 2;
 *   string last_name = 3;
 *   int32 role = 4;
 *   google.protobuf.Timestamp date_of_birth = 5;
 *   google.protobuf.Timestamp created_at = 6;
 *   google.protobuf.Timestamp updated_at = 7;
 *   string metadata = 8;
 * }
 *
 * enum ProtoUserRole { UNSPECIFIED=0; STUDENT=1; PARENT=2; TEACHER=3; }
 * enum ProtoConsentType { UNSPECIFIED=0; ACADEMIC_SHARING=1; DATA_PROCESSING=2; MARKETING=3; PARENT_CHILD=4; RESEARCH=5; THIRD_PARTY=6; }
 */
const FILE_DESCRIPTOR =
  'ChN0ZXN0L2ZpeHR1cmVzLnByb3RvEg10ZXN0LmZpeHR1cmVzGh9nb29nbGUvcHJvdG9idWYvdGltZXN0YW1wLnByb3RvIvcBCgdQcm9maWxlEhIKCmFjY291bnRfaWQYASABKAkSEgoKZmlyc3RfbmFtZRgCIAEoCRIRCglsYXN0X25hbWUYAyABKAkSDAoEcm9sZRgEIAEoBRIxCg1kYXRlX29mX2JpcnRoGAUgASgLMhouZ29vZ2xlLnByb3RvYnVmLlRpbWVzdGFtcBIuCgpjcmVhdGVkX2F0GAYgASgLMhouZ29vZ2xlLnByb3RvYnVmLlRpbWVzdGFtcBIuCgp1cGRhdGVkX2F0GAcgASgLMhouZ29vZ2xlLnByb3RvYnVmLlRpbWVzdGFtcBIQCghtZXRhZGF0YRgIIAEoCSpGCg1Qcm90b1VzZXJSb2xlEg8KC1VOU1BFQ0lGSUVEEAASCwoHU1RVREVOVBABEgoKBlBBUkVOVBACEgsKB1RFQUNIRVIQAyqOAQoQUHJvdG9Db25zZW50VHlwZRIPCgtVTlNQRUNJRklFRBAAEhQKEEFDQURFTUlDX1NIQVJJTkcQARITCg9EQVRBX1BST0NFU1NJTkcQAhINCglNQVJLRVRJTkcQAxIQCgxQQVJFTlRfQ0hJTEQQBBIMCghSRVNFQVJDSBAFEg8KC1RISVJEX1BBUlRZEAZiBnByb3RvMw==';

const file = fileDesc(FILE_DESCRIPTOR, [file_google_protobuf_timestamp]);

// Profile message type and schema
export type Profile = Message<'test.fixtures.Profile'> & {
  accountId: string;
  firstName: string;
  lastName: string;
  role: number;
  dateOfBirth?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  metadata: string;
};

export const ProfileSchema = messageDesc<Profile>(file, 0);

// Enum objects matching the shape that protoc-gen-es generates
export const ProtoUserRole = {
  UNSPECIFIED: 0,
  STUDENT: 1,
  PARENT: 2,
  TEACHER: 3,
} as const;

export const ProtoConsentType = {
  UNSPECIFIED: 0,
  ACADEMIC_SHARING: 1,
  DATA_PROCESSING: 2,
  MARKETING: 3,
  PARENT_CHILD: 4,
  RESEARCH: 5,
  THIRD_PARTY: 6,
} as const;
