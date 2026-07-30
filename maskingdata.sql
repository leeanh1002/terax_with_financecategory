-- masking data employee
BEGIN;

-- 01. EMP-1001 - Dương Minh Neo
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Dương Minh Neo', 'Nam', 'Giám đốc Điều hành', 'L5', '1', '669', 'Active', 'EMP-1001', 'Super Admin', 'Hà Nội', 'neo.duong@mps-asia.com', '0901000001', '12 Trần Duy Hưng, Cầu Giấy, Hà Nội', 'Dương Minh Anh', '0911000001', 'BHXH00001001', 'MST00001001', DATE '2020-01-06', '100000001001', 'Vietcombank', 'Hà Nội', 'Điều hành hoạt động chung và phê duyệt các quyết định quản trị.', 'EMP-1001', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1001'
);

-- 02. EMP-1002 - Nguyễn Loan Anh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Nguyễn Loan Anh', 'Nữ', 'Giám đốc Nhân sự', 'L5', '1', '670', 'Active', 'EMP-1002', 'Super Admin', 'Hà Nội', 'loananh.nguyen@mps-asia.com', '0901000002', '25 Nguyễn Chí Thanh, Đống Đa, Hà Nội', 'Nguyễn Văn Thành', '0911000002', 'BHXH00001002', 'MST00001002', DATE '2020-03-16', '100000001002', 'Techcombank', 'Hà Nội', 'Quản lý nhân sự, tuyển dụng, đào tạo và chính sách lao động.', 'EMP-1002', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1002'
);

-- 03. EMP-1003 - Trần Đức Dylan
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Trần Đức Dylan', 'Nam', 'Giám đốc Công nghệ', 'L5', '1', '674', 'Active', 'EMP-1003', 'Super Admin', 'TP. Hồ Chí Minh', 'dylan.tran@mps-asia.com', '0901000003', '68 Nguyễn Thị Minh Khai, Quận 3, TP. Hồ Chí Minh', 'Trần Ngọc Minh', '0911000003', 'BHXH00001003', 'MST00001003', DATE '2020-05-11', '100000001003', 'ACB', 'TP. Hồ Chí Minh', 'Quản lý chiến lược công nghệ, hệ thống và đội ngũ kỹ thuật.', 'EMP-1003', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1003'
);

-- 04. EMP-1004 - Nguyễn Minh Anh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Nguyễn Minh Anh', 'Nữ', 'Kỹ sư Phần mềm', 'Tier 2', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Hà Nội', 'minhanh.nguyen@mps-asia.com', '0901000004', '14 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Nguyễn Văn An', '0911000004', 'BHXH00001004', 'MST00001004', DATE '2021-01-04', '100000001004', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Kỹ sư Phần mềm và báo cáo cho quản lý trực tiếp.', 'EMP-1004', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1004'
);

-- 05. EMP-1005 - Trần Quốc Bảo
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Trần Quốc Bảo', 'Nam', 'Chuyên viên Nhân sự', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'TP. Hồ Chí Minh', 'quocbao.tran@mps-asia.com', '0901000005', '15 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Trần Thị Mai', '0911000005', 'BHXH00001005', 'MST00001005', DATE '2021-01-21', '100000001005', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Chuyên viên Nhân sự và báo cáo cho quản lý trực tiếp.', 'EMP-1005', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1005'
);

-- 06. EMP-1006 - Lê Thu Trang
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Lê Thu Trang', 'Nữ', 'Chuyên viên Kinh doanh', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Đà Nẵng', 'thutrang.le@mps-asia.com', '0901000006', '16 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Nguyễn Văn An', '0911000006', 'BHXH00001006', 'MST00001006', DATE '2021-02-07', '100000001006', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Chuyên viên Kinh doanh và báo cáo cho quản lý trực tiếp.', 'EMP-1006', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1006'
);

-- 07. EMP-1007 - Phạm Hoàng Nam
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Phạm Hoàng Nam', 'Nam', 'Kỹ sư Dữ liệu', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Hải Phòng', 'hoangnam.pham@mps-asia.com', '0901000007', '17 Lạch Tray, Ngô Quyền, Hải Phòng', 'Trần Thị Mai', '0911000007', 'BHXH00001007', 'MST00001007', DATE '2021-02-24', '100000001007', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Kỹ sư Dữ liệu và báo cáo cho quản lý trực tiếp.', 'EMP-1007', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1007'
);

-- 08. EMP-1008 - Hoàng Ngọc Linh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Hoàng Ngọc Linh', 'Nữ', 'Chuyên viên Tuyển dụng', 'Tier 2', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Cần Thơ', 'ngoclinh.hoang@mps-asia.com', '0901000008', '18 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Nguyễn Văn An', '0911000008', 'BHXH00001008', 'MST00001008', DATE '2021-03-13', '100000001008', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Chuyên viên Tuyển dụng và báo cáo cho quản lý trực tiếp.', 'EMP-1008', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1008'
);

-- 09. EMP-1009 - Huỳnh Đức Huy
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Huỳnh Đức Huy', 'Nam', 'Chuyên viên Chăm sóc Khách hàng', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Hà Nội', 'duchuy.huynh@mps-asia.com', '0901000009', '19 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Trần Thị Mai', '0911000009', 'BHXH00001009', 'MST00001009', DATE '2021-03-30', '100000001009', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Chuyên viên Chăm sóc Khách hàng và báo cáo cho quản lý trực tiếp.', 'EMP-1009', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1009'
);

-- 10. EMP-1010 - Phan Gia Hân
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Phan Gia Hân', 'Nữ', 'Kỹ sư Hệ thống', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'TP. Hồ Chí Minh', 'giahan.phan@mps-asia.com', '0901000010', '20 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Nguyễn Văn An', '0911000010', 'BHXH00001010', 'MST00001010', DATE '2021-04-16', '100000001010', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Kỹ sư Hệ thống và báo cáo cho quản lý trực tiếp.', 'EMP-1010', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1010'
);

-- 11. EMP-1011 - Vũ Thanh Tùng
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Vũ Thanh Tùng', 'Nam', 'Chuyên viên C&B', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Đà Nẵng', 'thanhtung.vu@mps-asia.com', '0901000011', '21 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Trần Thị Mai', '0911000011', 'BHXH00001011', 'MST00001011', DATE '2021-05-03', '100000001011', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Chuyên viên C&B và báo cáo cho quản lý trực tiếp.', 'EMP-1011', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1011'
);

-- 12. EMP-1012 - Võ Khánh Vy
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Võ Khánh Vy', 'Nữ', 'Chuyên viên Phân tích Nghiệp vụ', 'Tier 2', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Hải Phòng', 'khanhvy.vo@mps-asia.com', '0901000012', '22 Lạch Tray, Ngô Quyền, Hải Phòng', 'Nguyễn Văn An', '0911000012', 'BHXH00001012', 'MST00001012', DATE '2021-05-20', '100000001012', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Chuyên viên Phân tích Nghiệp vụ và báo cáo cho quản lý trực tiếp.', 'EMP-1012', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1012'
);

-- 13. EMP-1013 - Đặng Quang Minh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Đặng Quang Minh', 'Nam', 'Chuyên viên Kiểm thử', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Cần Thơ', 'quangminh.dang@mps-asia.com', '0901000013', '23 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Trần Thị Mai', '0911000013', 'BHXH00001013', 'MST00001013', DATE '2021-06-06', '100000001013', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Chuyên viên Kiểm thử và báo cáo cho quản lý trực tiếp.', 'EMP-1013', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1013'
);

-- 14. EMP-1014 - Bùi Hải Yến
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Bùi Hải Yến', 'Nữ', 'Chuyên viên Hành chính', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Hà Nội', 'haiyen.bui@mps-asia.com', '0901000014', '24 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Nguyễn Văn An', '0911000014', 'BHXH00001014', 'MST00001014', DATE '2021-06-23', '100000001014', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Chuyên viên Hành chính và báo cáo cho quản lý trực tiếp.', 'EMP-1014', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1014'
);

-- 15. EMP-1015 - Đỗ Tuấn Kiệt
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Đỗ Tuấn Kiệt', 'Nam', 'Điều phối viên Dự án', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'TP. Hồ Chí Minh', 'tuankiet.do@mps-asia.com', '0901000015', '25 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Trần Thị Mai', '0911000015', 'BHXH00001015', 'MST00001015', DATE '2021-07-10', '100000001015', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Điều phối viên Dự án và báo cáo cho quản lý trực tiếp.', 'EMP-1015', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1015'
);

-- 16. EMP-1016 - Hồ Mai Phương
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Hồ Mai Phương', 'Nữ', 'Chuyên viên Phân tích Dữ liệu', 'Tier 2', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Đà Nẵng', 'maiphuong.ho@mps-asia.com', '0901000016', '26 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Nguyễn Văn An', '0911000016', 'BHXH00001016', 'MST00001016', DATE '2021-07-27', '100000001016', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Chuyên viên Phân tích Dữ liệu và báo cáo cho quản lý trực tiếp.', 'EMP-1016', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1016'
);

-- 17. EMP-1017 - Ngô Nhật Anh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Ngô Nhật Anh', 'Nam', 'Chuyên viên Đào tạo', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Hải Phòng', 'nhatanh.ngo@mps-asia.com', '0901000017', '27 Lạch Tray, Ngô Quyền, Hải Phòng', 'Trần Thị Mai', '0911000017', 'BHXH00001017', 'MST00001017', DATE '2021-08-13', '100000001017', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Chuyên viên Đào tạo và báo cáo cho quản lý trực tiếp.', 'EMP-1017', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1017'
);

-- 18. EMP-1018 - Dương Thảo My
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Dương Thảo My', 'Nữ', 'Chuyên viên Marketing', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Cần Thơ', 'thaomy.duong@mps-asia.com', '0901000018', '28 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Nguyễn Văn An', '0911000018', 'BHXH00001018', 'MST00001018', DATE '2021-08-30', '100000001018', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Chuyên viên Marketing và báo cáo cho quản lý trực tiếp.', 'EMP-1018', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1018'
);

-- 19. EMP-1019 - Lý Công Thành
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Lý Công Thành', 'Nam', 'Quản trị Cơ sở dữ liệu', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Hà Nội', 'congthanh.ly@mps-asia.com', '0901000019', '29 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Trần Thị Mai', '0911000019', 'BHXH00001019', 'MST00001019', DATE '2021-09-16', '100000001019', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Quản trị Cơ sở dữ liệu và báo cáo cho quản lý trực tiếp.', 'EMP-1019', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1019'
);

-- 20. EMP-1020 - Đinh Bảo Châu
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Đinh Bảo Châu', 'Nữ', 'Chuyên viên Kế toán', 'Tier 2', '1', '670', 'Active', 'EMP-1002', 'Staff', 'TP. Hồ Chí Minh', 'baochau.dinh@mps-asia.com', '0901000020', '30 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Nguyễn Văn An', '0911000020', 'BHXH00001020', 'MST00001020', DATE '2021-10-03', '100000001020', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Chuyên viên Kế toán và báo cáo cho quản lý trực tiếp.', 'EMP-1020', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1020'
);

-- 21. EMP-1021 - Mai Trung Kiên
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Mai Trung Kiên', 'Nam', 'Chuyên viên Mua hàng', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Đà Nẵng', 'trungkien.mai@mps-asia.com', '0901000021', '31 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Trần Thị Mai', '0911000021', 'BHXH00001021', 'MST00001021', DATE '2021-10-20', '100000001021', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Chuyên viên Mua hàng và báo cáo cho quản lý trực tiếp.', 'EMP-1021', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1021'
);

-- 22. EMP-1022 - Tạ Phương Thảo
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Tạ Phương Thảo', 'Nữ', 'Chuyên viên Hỗ trợ Kỹ thuật', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Hải Phòng', 'phuongthao.ta@mps-asia.com', '0901000022', '32 Lạch Tray, Ngô Quyền, Hải Phòng', 'Nguyễn Văn An', '0911000022', 'BHXH00001022', 'MST00001022', DATE '2021-11-06', '100000001022', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Chuyên viên Hỗ trợ Kỹ thuật và báo cáo cho quản lý trực tiếp.', 'EMP-1022', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1022'
);

-- 23. EMP-1023 - Cao Đức Anh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Cao Đức Anh', 'Nam', 'Chuyên viên Tài chính', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Cần Thơ', 'ducanh.cao@mps-asia.com', '0901000023', '33 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Trần Thị Mai', '0911000023', 'BHXH00001023', 'MST00001023', DATE '2021-11-23', '100000001023', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Chuyên viên Tài chính và báo cáo cho quản lý trực tiếp.', 'EMP-1023', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1023'
);

-- 24. EMP-1024 - Chu Minh Khang
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Chu Minh Khang', 'Nam', 'Chuyên viên Pháp chế', 'Tier 2', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Hà Nội', 'minhkhang.chu@mps-asia.com', '0901000024', '34 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Trần Thị Mai', '0911000024', 'BHXH00001024', 'MST00001024', DATE '2021-12-10', '100000001024', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Chuyên viên Pháp chế và báo cáo cho quản lý trực tiếp.', 'EMP-1024', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1024'
);

-- 25. EMP-1025 - Trương Mỹ Duyên
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Trương Mỹ Duyên', 'Nữ', 'Kỹ sư DevOps', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'TP. Hồ Chí Minh', 'myduyen.truong@mps-asia.com', '0901000025', '35 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Nguyễn Văn An', '0911000025', 'BHXH00001025', 'MST00001025', DATE '2021-12-27', '100000001025', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Kỹ sư DevOps và báo cáo cho quản lý trực tiếp.', 'EMP-1025', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1025'
);

-- 26. EMP-1026 - Lương Quốc Việt
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Lương Quốc Việt', 'Nam', 'Điều phối viên Văn phòng', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Đà Nẵng', 'quocviet.luong@mps-asia.com', '0901000026', '36 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Trần Thị Mai', '0911000026', 'BHXH00001026', 'MST00001026', DATE '2022-01-13', '100000001026', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Điều phối viên Văn phòng và báo cáo cho quản lý trực tiếp.', 'EMP-1026', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1026'
);

-- 27. EMP-1027 - Quách Gia Bảo
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Quách Gia Bảo', 'Nam', 'Chuyên viên Vận hành', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Hải Phòng', 'giabao.quach@mps-asia.com', '0901000027', '37 Lạch Tray, Ngô Quyền, Hải Phòng', 'Trần Thị Mai', '0911000027', 'BHXH00001027', 'MST00001027', DATE '2022-01-30', '100000001027', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Chuyên viên Vận hành và báo cáo cho quản lý trực tiếp.', 'EMP-1027', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1027'
);

-- 28. EMP-1028 - Lâm Thu Hà
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Lâm Thu Hà', 'Nữ', 'Kỹ sư Phần mềm', 'Tier 2', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Cần Thơ', 'thuha.lam@mps-asia.com', '0901000028', '38 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Nguyễn Văn An', '0911000028', 'BHXH00001028', 'MST00001028', DATE '2022-02-16', '100000001028', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Kỹ sư Phần mềm và báo cáo cho quản lý trực tiếp.', 'EMP-1028', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1028'
);

-- 29. EMP-1029 - Kiều Anh Tuấn
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Kiều Anh Tuấn', 'Nam', 'Chuyên viên Nhân sự', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Hà Nội', 'anhtuan.kieu@mps-asia.com', '0901000029', '39 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Trần Thị Mai', '0911000029', 'BHXH00001029', 'MST00001029', DATE '2022-03-05', '100000001029', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Chuyên viên Nhân sự và báo cáo cho quản lý trực tiếp.', 'EMP-1029', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1029'
);

-- 30. EMP-1030 - Tôn Nữ Minh Thư
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Tôn Nữ Minh Thư', 'Nữ', 'Chuyên viên Kinh doanh', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'TP. Hồ Chí Minh', 'minhthu.tonnu@mps-asia.com', '0901000030', '40 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Nguyễn Văn An', '0911000030', 'BHXH00001030', 'MST00001030', DATE '2022-03-22', '100000001030', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Chuyên viên Kinh doanh và báo cáo cho quản lý trực tiếp.', 'EMP-1030', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1030'
);

-- 31. EMP-1031 - Triệu Hoàng Long
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Triệu Hoàng Long', 'Nam', 'Kỹ sư Dữ liệu', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Đà Nẵng', 'hoanglong.trieu@mps-asia.com', '0901000031', '41 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Trần Thị Mai', '0911000031', 'BHXH00001031', 'MST00001031', DATE '2022-04-08', '100000001031', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Kỹ sư Dữ liệu và báo cáo cho quản lý trực tiếp.', 'EMP-1031', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1031'
);

-- 32. EMP-1032 - Ninh Ngọc Mai
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Ninh Ngọc Mai', 'Nữ', 'Chuyên viên Tuyển dụng', 'Tier 2', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Hải Phòng', 'ngocmai.ninh@mps-asia.com', '0901000032', '42 Lạch Tray, Ngô Quyền, Hải Phòng', 'Nguyễn Văn An', '0911000032', 'BHXH00001032', 'MST00001032', DATE '2022-04-25', '100000001032', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Chuyên viên Tuyển dụng và báo cáo cho quản lý trực tiếp.', 'EMP-1032', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1032'
);

-- 33. EMP-1033 - Hà Đức Thịnh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Hà Đức Thịnh', 'Nam', 'Chuyên viên Chăm sóc Khách hàng', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Cần Thơ', 'ducthinh.ha@mps-asia.com', '0901000033', '43 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Trần Thị Mai', '0911000033', 'BHXH00001033', 'MST00001033', DATE '2022-05-12', '100000001033', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Chuyên viên Chăm sóc Khách hàng và báo cáo cho quản lý trực tiếp.', 'EMP-1033', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1033'
);

-- 34. EMP-1034 - La Thanh Hương
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'La Thanh Hương', 'Nữ', 'Kỹ sư Hệ thống', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Hà Nội', 'thanhhuong.la@mps-asia.com', '0901000034', '44 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Nguyễn Văn An', '0911000034', 'BHXH00001034', 'MST00001034', DATE '2022-05-29', '100000001034', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Kỹ sư Hệ thống và báo cáo cho quản lý trực tiếp.', 'EMP-1034', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1034'
);

-- 35. EMP-1035 - Thái Minh Đức
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Thái Minh Đức', 'Nam', 'Chuyên viên C&B', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'TP. Hồ Chí Minh', 'minhduc.thai@mps-asia.com', '0901000035', '45 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Trần Thị Mai', '0911000035', 'BHXH00001035', 'MST00001035', DATE '2022-06-15', '100000001035', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Chuyên viên C&B và báo cáo cho quản lý trực tiếp.', 'EMP-1035', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1035'
);

-- 36. EMP-1036 - Châu Bảo Ngọc
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Châu Bảo Ngọc', 'Nữ', 'Chuyên viên Phân tích Nghiệp vụ', 'Tier 2', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Đà Nẵng', 'baongoc.chau@mps-asia.com', '0901000036', '46 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Nguyễn Văn An', '0911000036', 'BHXH00001036', 'MST00001036', DATE '2022-07-02', '100000001036', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Chuyên viên Phân tích Nghiệp vụ và báo cáo cho quản lý trực tiếp.', 'EMP-1036', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1036'
);

-- 37. EMP-1037 - Tăng Quốc Khánh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Tăng Quốc Khánh', 'Nam', 'Chuyên viên Kiểm thử', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Hải Phòng', 'quockhanh.tang@mps-asia.com', '0901000037', '47 Lạch Tray, Ngô Quyền, Hải Phòng', 'Trần Thị Mai', '0911000037', 'BHXH00001037', 'MST00001037', DATE '2022-07-19', '100000001037', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Chuyên viên Kiểm thử và báo cáo cho quản lý trực tiếp.', 'EMP-1037', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1037'
);

-- 38. EMP-1038 - Quản Thị Lan
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Quản Thị Lan', 'Nữ', 'Chuyên viên Hành chính', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Cần Thơ', 'thilan.quan@mps-asia.com', '0901000038', '48 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Nguyễn Văn An', '0911000038', 'BHXH00001038', 'MST00001038', DATE '2022-08-05', '100000001038', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Chuyên viên Hành chính và báo cáo cho quản lý trực tiếp.', 'EMP-1038', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1038'
);

-- 39. EMP-1039 - Mạc Thành Đạt
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Mạc Thành Đạt', 'Nam', 'Điều phối viên Dự án', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Hà Nội', 'thanhdat.mac@mps-asia.com', '0901000039', '49 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Trần Thị Mai', '0911000039', 'BHXH00001039', 'MST00001039', DATE '2022-08-22', '100000001039', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Điều phối viên Dự án và báo cáo cho quản lý trực tiếp.', 'EMP-1039', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1039'
);

-- 40. EMP-1040 - Âu Nhật Minh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Âu Nhật Minh', 'Nam', 'Chuyên viên Phân tích Dữ liệu', 'Tier 2', '1', '674', 'Active', 'EMP-1003', 'Staff', 'TP. Hồ Chí Minh', 'nhatminh.au@mps-asia.com', '0901000040', '50 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Trần Thị Mai', '0911000040', 'BHXH00001040', 'MST00001040', DATE '2022-09-08', '100000001040', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Chuyên viên Phân tích Dữ liệu và báo cáo cho quản lý trực tiếp.', 'EMP-1040', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1040'
);

-- 41. EMP-1041 - Tô Hải Nam
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Tô Hải Nam', 'Nam', 'Chuyên viên Đào tạo', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Đà Nẵng', 'hainam.to@mps-asia.com', '0901000041', '51 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Trần Thị Mai', '0911000041', 'BHXH00001041', 'MST00001041', DATE '2022-09-25', '100000001041', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Chuyên viên Đào tạo và báo cáo cho quản lý trực tiếp.', 'EMP-1041', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1041'
);

-- 42. EMP-1042 - Sơn Ngọc Anh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Sơn Ngọc Anh', 'Nữ', 'Chuyên viên Marketing', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Hải Phòng', 'ngocanh.son@mps-asia.com', '0901000042', '52 Lạch Tray, Ngô Quyền, Hải Phòng', 'Nguyễn Văn An', '0911000042', 'BHXH00001042', 'MST00001042', DATE '2022-10-12', '100000001042', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Chuyên viên Marketing và báo cáo cho quản lý trực tiếp.', 'EMP-1042', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1042'
);

-- 43. EMP-1043 - Thạch Quang Huy
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Thạch Quang Huy', 'Nam', 'Quản trị Cơ sở dữ liệu', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Cần Thơ', 'quanghuy.thach@mps-asia.com', '0901000043', '53 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Trần Thị Mai', '0911000043', 'BHXH00001043', 'MST00001043', DATE '2022-10-29', '100000001043', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Quản trị Cơ sở dữ liệu và báo cáo cho quản lý trực tiếp.', 'EMP-1043', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1043'
);

-- 44. EMP-1044 - Diệp Thanh Trúc
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Diệp Thanh Trúc', 'Nữ', 'Chuyên viên Kế toán', 'Tier 2', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Hà Nội', 'thanhtruc.diep@mps-asia.com', '0901000044', '54 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Nguyễn Văn An', '0911000044', 'BHXH00001044', 'MST00001044', DATE '2022-11-15', '100000001044', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Chuyên viên Kế toán và báo cáo cho quản lý trực tiếp.', 'EMP-1044', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1044'
);

-- 45. EMP-1045 - Hứa Minh Tâm
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Hứa Minh Tâm', 'Nam', 'Chuyên viên Mua hàng', 'Tier 1', '1', '669', 'Active', 'EMP-1001', 'Staff', 'TP. Hồ Chí Minh', 'minhtam.hua@mps-asia.com', '0901000045', '55 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Trần Thị Mai', '0911000045', 'BHXH00001045', 'MST00001045', DATE '2022-12-02', '100000001045', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Chuyên viên Mua hàng và báo cáo cho quản lý trực tiếp.', 'EMP-1045', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1045'
);

-- 46. EMP-1046 - Khổng Bích Ngọc
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Khổng Bích Ngọc', 'Nữ', 'Chuyên viên Hỗ trợ Kỹ thuật', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Đà Nẵng', 'bichngoc.khong@mps-asia.com', '0901000046', '56 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', 'Nguyễn Văn An', '0911000046', 'BHXH00001046', 'MST00001046', DATE '2022-12-19', '100000001046', 'BIDV', 'Đà Nẵng', 'Thực hiện công việc của vị trí Chuyên viên Hỗ trợ Kỹ thuật và báo cáo cho quản lý trực tiếp.', 'EMP-1046', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1046'
);

-- 47. EMP-1047 - Trịnh Quốc Dũng
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Trịnh Quốc Dũng', 'Nam', 'Chuyên viên Tài chính', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'Hải Phòng', 'quocdung.trinh@mps-asia.com', '0901000047', '57 Lạch Tray, Ngô Quyền, Hải Phòng', 'Trần Thị Mai', '0911000047', 'BHXH00001047', 'MST00001047', DATE '2023-01-05', '100000001047', 'VietinBank', 'Hải Phòng', 'Thực hiện công việc của vị trí Chuyên viên Tài chính và báo cáo cho quản lý trực tiếp.', 'EMP-1047', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1047'
);

-- 48. EMP-1048 - Nguyễn Hà Giang
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Nguyễn Hà Giang', 'Nữ', 'Chuyên viên Pháp chế', 'Tier 2', '1', '669', 'Active', 'EMP-1001', 'Staff', 'Cần Thơ', 'hagiang.nguyen@mps-asia.com', '0901000048', '58 Đường 30 Tháng 4, Ninh Kiều, Cần Thơ', 'Nguyễn Văn An', '0911000048', 'BHXH00001048', 'MST00001048', DATE '2023-01-22', '100000001048', 'ACB', 'Cần Thơ', 'Thực hiện công việc của vị trí Chuyên viên Pháp chế và báo cáo cho quản lý trực tiếp.', 'EMP-1048', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1048'
);

-- 49. EMP-1049 - Trần Minh Quân
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Trần Minh Quân', 'Nam', 'Kỹ sư DevOps', 'Tier 1', '1', '674', 'Active', 'EMP-1003', 'Staff', 'Hà Nội', 'minhquan.tran@mps-asia.com', '0901000049', '59 Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Trần Thị Mai', '0911000049', 'BHXH00001049', 'MST00001049', DATE '2023-02-08', '100000001049', 'Vietcombank', 'Hà Nội', 'Thực hiện công việc của vị trí Kỹ sư DevOps và báo cáo cho quản lý trực tiếp.', 'EMP-1049', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1049'
);

-- 50. EMP-1050 - Lê Kim Oanh
INSERT INTO public.employee (
    full_name, gen, "position", employee_level, company_id, department_id,
    status, direct_manager, role, location_base, email,
    phone, address, emergency_contact_name, emergency_contact_phone,
    social_insurance_code, pit_code, start_date, bank_account,
    bank_name, bank_city, sow, independent_id, created_by, created_date, log
)
VALUES (
    'Lê Kim Oanh', 'Nữ', 'Điều phối viên Văn phòng', 'Tier 1', '1', '670', 'Active', 'EMP-1002', 'Staff', 'TP. Hồ Chí Minh', 'kimoanh.le@mps-asia.com', '0901000050', '60 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh', 'Nguyễn Văn An', '0911000050', 'BHXH00001050', 'MST00001050', DATE '2023-02-25', '100000001050', 'Techcombank', 'TP. Hồ Chí Minh', 'Thực hiện công việc của vị trí Điều phối viên Văn phòng và báo cáo cho quản lý trực tiếp.', 'EMP-1050', 'seed_data_vi_50', NOW(), 'Dữ liệu giả tiếng Việt - nhân viên EMP-1050'
);

COMMIT;