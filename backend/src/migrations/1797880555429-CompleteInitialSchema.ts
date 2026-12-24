
import { MigrationInterface, QueryRunner } from "typeorm";

export class CompleteInitialSchema1797880555429 implements MigrationInterface {
    name = 'CompleteInitialSchema1797880555429'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // roles and users tables already exist in the database.
        // Create the remaining tables.

        await queryRunner.query(`CREATE TABLE "staff_profiles" ("staff_id" integer NOT NULL, "department" character varying(120) NOT NULL, "office_location" character varying(120) NOT NULL, CONSTRAINT "PK_4f32f1a897f75bafed4199fb0bf" PRIMARY KEY ("staff_id"))`);

        await queryRunner.query(`CREATE TABLE "working_hours" ("id" SERIAL NOT NULL, "staff_id" integer NOT NULL, "day_of_week" character varying NOT NULL, "start_time" TIME NOT NULL, "end_time" TIME NOT NULL, CONSTRAINT "PK_5f84d2fa3953367fe9d704d8df6" PRIMARY KEY ("id"))`);

        await queryRunner.query(`CREATE TABLE "unavailable_periods" ("id" SERIAL NOT NULL, "staff_id" integer NOT NULL, "start_datetime" TIMESTAMP WITH TIME ZONE NOT NULL, "end_datetime" TIMESTAMP WITH TIME ZONE NOT NULL, "reason" character varying(180) NOT NULL DEFAULT '', CONSTRAINT "PK_dde8982b6119a16ed77e598bfd9" PRIMARY KEY ("id"))`);

        await queryRunner.query(`CREATE TYPE "public"."appointments_status_enum" AS ENUM('Pending', 'Accepted', 'Rejected', 'Cancelled')`);

        await queryRunner.query(`CREATE TABLE "appointments" ("appointment_id" SERIAL NOT NULL, "student_id" integer NOT NULL, "staff_id" integer NOT NULL, "start_datetime" TIMESTAMP WITH TIME ZONE NOT NULL, "end_datetime" TIMESTAMP WITH TIME ZONE NOT NULL, "status" "public"."appointments_status_enum" NOT NULL DEFAULT 'Pending', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_dde485d1b7ca51845c075befb6b" PRIMARY KEY ("appointment_id"))`);

        await queryRunner.query(`ALTER TABLE "staff_profiles" ADD CONSTRAINT "FK_4f32f1a897f75bafed4199fb0bf" FOREIGN KEY ("staff_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        await queryRunner.query(`ALTER TABLE "working_hours" ADD CONSTRAINT "FK_dbc3ee77e78eb8d22fe25671b50" FOREIGN KEY ("staff_id") REFERENCES "staff_profiles"("staff_id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        await queryRunner.query(`ALTER TABLE "unavailable_periods" ADD CONSTRAINT "FK_43811c748102777e5f470d095d4" FOREIGN KEY ("staff_id") REFERENCES "staff_profiles"("staff_id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        await queryRunner.query(`ALTER TABLE "appointments" ADD CONSTRAINT "FK_d62d6bb36d87c9ad5eddfabc098" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);

        await queryRunner.query(`ALTER TABLE "appointments" ADD CONSTRAINT "FK_d211f77ba4a4f32903f0fb73a75" FOREIGN KEY ("staff_id") REFERENCES "staff_profiles"("staff_id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "appointments" DROP CONSTRAINT "FK_d211f77ba4a4f32903f0fb73a75"`);

        await queryRunner.query(`ALTER TABLE "appointments" DROP CONSTRAINT "FK_d62d6bb36d87c9ad5eddfabc098"`);

        await queryRunner.query(`ALTER TABLE "unavailable_periods" DROP CONSTRAINT "FK_43811c748102777e5f470d095d4"`);

        await queryRunner.query(`ALTER TABLE "working_hours" DROP CONSTRAINT "FK_dbc3ee77e78eb8d22fe25671b50"`);

        await queryRunner.query(`ALTER TABLE "staff_profiles" DROP CONSTRAINT "FK_4f32f1a897f75bafed4199fb0bf"`);

        await queryRunner.query(`DROP TABLE "appointments"`);

        await queryRunner.query(`DROP TYPE "public"."appointments_status_enum"`);

        await queryRunner.query(`DROP TABLE "unavailable_periods"`);

        await queryRunner.query(`DROP TABLE "working_hours"`);

        await queryRunner.query(`DROP TABLE "staff_profiles"`);

        // Keep existing users and roles tables.
    }
}
