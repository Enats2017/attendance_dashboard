<?php

//echo  phpinfo();exit;
/**
 * Consolidated API for Attendance Dashboard
 * Handles all requests through a single entry point using actions.
 */
// Suppress errors for clean JSON output
ini_set('display_errors', 0);
error_reporting(0);
ini_set('memory_limit', '5120M');        
ini_set('max_execution_time', 800);

// Speed: gzip-compress the JSON response when the browser supports it (large dashboard payloads shrink ~10x).
// ob_gzhandler checks Accept-Encoding itself; skipped if the server already compresses PHP output.
if (!ini_get('zlib.output_compression') && extension_loaded('zlib')) {
    ob_start('ob_gzhandler');
}

header('Content-Type: application/json');
session_start();
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '*';
if ($origin !== '*') {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
} else {
    header('Access-Control-Allow-Origin: *');
}
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// --- Configuration ---
define('MYSQL_HOST', 'localhost');
define('MYSQL_USER', 'root');
define('MYSQL_PASS', '');
define('MYSQL_DB', 'attendance_db');

$sqlConfig = [
    "server" => "10.2.30.13",
    "database" => "eSSLSmartOffice",
    "uid" => "sa",
    "pwd" => "Wpl@123"
];
//getSQLServer();exit;

// --- Global Connection Objects (Lazy Loaded) ---
$mysqlConn = null;
$sqlServerConn = null;
function getMySQL() {
    global $mysqlConn;
    if ($mysqlConn) return $mysqlConn;
    $mysqlConn = @new mysqli(MYSQL_HOST, MYSQL_USER, MYSQL_PASS, MYSQL_DB);
    if ($mysqlConn->connect_error) {
        $mysqlConn = @new mysqli(MYSQL_HOST, MYSQL_USER, '', MYSQL_DB);
        if ($mysqlConn->connect_error) {
            die(json_encode(['success' => false, 'message' => 'MySQL Connection failed: ' . $mysqlConn->connect_error]));
        }
    }
    $mysqlConn->set_charset('utf8mb4');
    return $mysqlConn;
}


function getSQLServer() {
    global $sqlServerConn, $sqlConfig;
    if ($sqlServerConn) return $sqlServerConn;
    sqlsrv_configure("WarningsReturnAsErrors", 0);  // ← YOU REMOVED THIS
    $connectionInfo = [
        "Database" => $sqlConfig['database'],
        "Uid" => $sqlConfig['uid'],
        "PWD" => $sqlConfig['pwd'],
        "CharacterSet" => "UTF-8",
        "TrustServerCertificate" => true,
        "MultipleActiveResultSets" => true
    ];
    $sqlServerConn = sqlsrv_connect($sqlConfig['server'], $connectionInfo);
    if (!$sqlServerConn) {
        die(json_encode([
            'success' => false, 
            'message' => 'SQL Server Connection failed',
            'errors' => sqlsrv_errors()
        ]));
    }
    return $sqlServerConn;
}


// --- Input Handling ---
$input = json_decode(file_get_contents('php://input'), true);
if (!$input) $input = array_merge($_GET, $_POST);
//
$action = isset($input['action']) ? $input['action'] : '';

// Speed: release the session lock for actions that only read the session, so parallel requests
// from the same browser are not queued behind a slow one. $_SESSION stays readable after this.
if (!in_array($action, ['login', 'setup_password', 'logout'], true)) {
    session_write_close();
}

switch ($action) {
    case 'login':
        handleLogin($input);
        break;

    case 'setup_password':
        setupPassword($input);
        break;

    case 'dashboard_data':
        handleDashboardData($input);
        break;

    case 'dashboard_designation_parents':
        handleDashboardDesignationParents();
        break;
    
    case 'overtime_data':
        handleOvertimeData($input);
        break;

    case 'get_subadmins':
        if (!checkModulePermission('get_subadmins')) return;
        getSubAdmins();
        break;

    case 'get_department_designation_mapping':
        if (!checkModulePermission('department_designation_mapping')) return;
        handleGetDepartmentDesignationMapping($input);
        break;

    case 'save_department_designation_mapping':
        if (!checkModulePermission('department_designation_mapping')) return;
        handleSaveDepartmentDesignationMapping($input);
        break;

    case 'delete_department_designation_mapping':
        if (!checkModulePermission('department_designation_mapping')) return;
        handleDeleteDepartmentDesignationMapping($input);
        break;

    case 'get_designation_parent_mapping':
        if (!checkModulePermission('master_module')) return;
        handleGetDesignationParentMapping();
        break;

    case 'save_designation_parent_mapping':
        if (!checkModulePermission('master_module')) return;
        handleSaveDesignationParentMapping($input);
        break;

    case 'get_department_groups':
        handleGetDepartmentGroups($input);
        break;

    case 'save_department_group':
        handleSaveDepartmentGroup($input);
        break;

    case 'delete_department_group':
        handleDeleteDepartmentGroup($input);
        break;

    case 'set_department_group_status':
        handleSetDepartmentGroupStatus($input);
        break;

    case 'get_group_departments':
        handleGetGroupDepartments($input);
        break;

    case 'get_custom_location_groups':
        if (!checkModulePermission('manage_custom_location_groups')) return;
        handleGetCustomLocationGroups($input);
        break;

    case 'save_custom_location_group':
        if (!checkModulePermission('manage_custom_location_groups')) return;
        handleSaveCustomLocationGroup($input);
        break;

    case 'set_custom_location_group_status':
        if (!checkModulePermission('manage_custom_location_groups')) return;
        handleSetCustomLocationGroupStatus($input);
        break;

    case 'get_std_hc':
        handleGetStdHC($input);
        break;

    case 'get_designation_std_hc':
        handleGetDesignationStdHC($input);
        break;

    case 'sync_master_user_headcount':
        $sqlConn = getSQLServer();
        $result = syncMasterUserHeadcount($sqlConn);
        echo json_encode($result);
        exit;

    case 'bulk_update_designation_std_hc':
        handleBulkUpdateDesignationStdHC($input);
        break;

    case 'get_machine_std':
        handleGetMachineStd($input);
        break;

    case 'update_machine_std':
        handleUpdateMachineStd($input);
        break;

    case 'get_daily_machines':
        handleGetDailyMachines($input);
        break;

    case 'bulk_update_daily_machines':
        handleBulkUpdateDailyMachines($input);
        break;

    case 'get_report':
        handleGetReport($input);
        break;

    case 'get_depts':
        handleGetDepts($input);
        break;

    case 'get_locations':
        handleGetLocations($input);
        break;

    case 'get_companies':
        handleGetCompanies($input);
        break;

    case 'get_shifts':
        handleGetShifts($input);
        break;
        
    case 'get_designations_order':
        handleGetDesignationsOrder();
        break;

    case 'save_designations_order':
        handleSaveDesignationsOrder($input);
        break;

    case 'get_companies_order':
        handleGetCompaniesOrder();
        break;

    case 'save_companies_order':
        handleSaveCompaniesOrder($input);
        break;

    case 'get_locations_order':
        handleGetLocationsOrder();
        break;

    case 'save_locations_order':
        handleSaveLocationsOrder($input);
        break;

    case 'get_departments_order':
        handleGetDepartmentsOrder();
        break;

    case 'save_departments_order':
        handleSaveDepartmentsOrder($input);
        break;

    case 'get_designation_global_order':
        handleGetDesignationGlobalOrder();
        break;

    case 'save_designation_global_order':
        handleSaveDesignationGlobalOrder($input);
        break;

    case 'setup_db':
        handleSetupDB();
        break;

    case 'get_designation_families':
        handleGetDesignationFamilies();
        break;

    case 'save_designation_family':
        handleSaveDesignationFamily($input);
        break;

    case 'delete_designation_family':
        handleDeleteDesignationFamily($input);
        break;

    case 'save_designation_family_mapping':
        handleSaveDesignationFamilyMapping($input);
        break;

    case 'get_unmapped_designations':
        handleGetUnmappedDesignations();
        break;

    case 'logout':
        handleLogout();
        break;

    default:
        echo json_encode(['success' => false, 'message' => 'Invalid or missing action: ' . $action]);
        break;
}

// --- Function Implementations ---

function getPlaceholderIds($conn, $table, $idCol, $nameCol) {
    $badIds = [];
    $sql = "SELECT $idCol AS id, $nameCol AS name FROM $table";
    $stmt = sqlsrv_query($conn, $sql);
    if ($stmt) {
        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $name = strtolower(trim($row['name'] ?? ''));
            $isBad = in_array($name, ['default', 'none', '0', 'unknown', '.', ''])
                || strpos($name, 'default') !== false
                || stripos($row['name'] ?? '', 'del_') === 0;
            
                if ($isBad) {
                $badIds[] = intval($row['id']);
            }
        }
    }
    
    return $badIds;
}


//  RBAC (Role Based Access Control)
function getModulePermissionMap() {
    return [
        'master_module' => ['master'],
        'get_subadmins' => ['master'],
        'manage_custom_location_groups' => ['master']
    ];
}

function getCurrentUserRole() {
    $isMaster = $_SESSION['isMaster'] ?? false;
    return $isMaster ? 'master' : 'subadmin';
}

function checkModulePermission($moduleKey) {
    $map = getModulePermissionMap();
    $requiredRoles = $map[$moduleKey] ?? null;

    if ($requiredRoles === null) {
        return true; 
    }

    if (!isset($_SESSION['userId'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Not logged in']);
        return false;
    }

    $userRole = getCurrentUserRole();
    if (!in_array($userRole, $requiredRoles)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Access denied']);
        return false;
    }

    return true;
}


/**
 * Handle User Login
 */
function handleLogin($data) {
    $username = isset($data['username']) ? trim($data['username']) : '';
    $password = isset($data['password']) ? $data['password'] : '';

    if (empty($username) || empty($password)) {
        echo json_encode(['success' => false, 'message' => 'Username and password required']);
        return;
    }

    $conn = getSQLServer();

    $sql = "SELECT TOP 1 UserId, LoginName, LoginPassword, NewLoginPassword, RoleName, RecordStatus, EmployeeId FROM SystemUsers WHERE LoginName = ?";

    $stmt = sqlsrv_query($conn, $sql, [$username]);

    if (!$stmt) {
        echo json_encode([
            'success' => false,
            'message' => 'Database error'
        ]);
        return;
    }

    $user = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC);

    if (!$user) {
        echo json_encode([
            'success' => false,
            'message' => 'Invalid credentials'
        ]);
        return;
    }

    if ($user['RecordStatus'] != 1) {
        echo json_encode(['success' => false, 'message' => 'Account deactivated']);
        return;
    }

    if (is_null($user['NewLoginPassword']) || trim($user['NewLoginPassword']) === '') {
        $_SESSION['temp_user_id'] = $user['UserId'];
        echo json_encode([
            'success' => false,
            'require_password_setup' => true,
            'message' => 'First time login. Please set your password.',
            'user_id' => $user['UserId']
        ]);
        return;
    }

    if (!password_verify($password, $user['NewLoginPassword'])) {
        echo json_encode(['success' => false, 'message' => 'Invalid credentials']);
        return;
    }

    $locations = [];
    $companies = [];
    $departments = [];

    $stmtLoc = sqlsrv_query($conn, "SELECT LocationId FROM UserLocations WHERE UserId = ?", [$user['UserId']]);
    while ($row = sqlsrv_fetch_array($stmtLoc, SQLSRV_FETCH_ASSOC)) {
        $locations[] = intval($row['LocationId']);
    }
    $locationsAssigned = !empty($locations);

    if (empty($locations)) {
        $stmtAllLoc = sqlsrv_query($conn, "SELECT LocationId FROM Locations");
        while ($row = sqlsrv_fetch_array($stmtAllLoc, SQLSRV_FETCH_ASSOC)) {
            $locations[] = intval($row['LocationId']);
        }
    }

    $stmtComp = sqlsrv_query($conn, "SELECT CompanyId FROM UserCompanies WHERE UserId = ?", [$user['UserId']]);
    while ($row = sqlsrv_fetch_array($stmtComp, SQLSRV_FETCH_ASSOC)) {
        $companies[] = intval($row['CompanyId']);
    }
    $companiesAssigned = !empty($companies);

    if (empty($companies)) {
        $stmtAllComp = sqlsrv_query($conn, "SELECT CompanyId FROM Companies");
        while ($row = sqlsrv_fetch_array($stmtAllComp, SQLSRV_FETCH_ASSOC)) {
            $companies[] = intval($row['CompanyId']);
        }
    }

    $stmtDept = sqlsrv_query($conn, "SELECT DepartmentId FROM UserDepartments WHERE UserId = ?", [$user['UserId']]);
    while ($row = sqlsrv_fetch_array($stmtDept, SQLSRV_FETCH_ASSOC)) {
        $departments[] = intval($row['DepartmentId']);
    }
    $departmentsAssigned = !empty($departments);

    if (empty($departments)) {
        $stmtAllDept = sqlsrv_query($conn, "SELECT DepartmentId FROM Departments");
        while ($row = sqlsrv_fetch_array($stmtAllDept, SQLSRV_FETCH_ASSOC)) {
            $departments[] = intval($row['DepartmentId']);
        }
    }

    $placeholderIds = [
        'designation' => getPlaceholderIds($conn, 'Designations', 'DesignationId', 'DesignationsName'),
        'department' => getPlaceholderIds($conn, 'Departments', 'DepartmentId', 'DepartmentFName'),
        'company' => getPlaceholderIds($conn, 'Companies', 'CompanyId', 'CompanyFName'),
        'shiftGroup' => getPlaceholderIds($conn, 'ShiftGroups', 'ShiftGroupId', 'ShiftGroupName'),
        'location' => getPlaceholderIds($conn, 'Locations', 'LocationId', 'LocationName'),
    ];

    // Master = koi bhi dimension (location/company/department) me explicit restriction nahi hai
    $isMaster = !$locationsAssigned && !$companiesAssigned && !$departmentsAssigned;

    $_SESSION['userId'] = $user['UserId'];
    $_SESSION['username'] = $user['LoginName'];
    $_SESSION['locations'] = $locations;
    $_SESSION['companies'] = $companies;
    $_SESSION['departments'] = $departments;
    $_SESSION['isMaster'] = $isMaster;
    $_SESSION['placeholderIds'] = $placeholderIds;

    echo json_encode([
        'success' => true,
        'message' => 'Login successful',
        'user' => [
            'id' => $user['UserId'],
            'username' => $user['LoginName'],
            'employee_id' => $user['EmployeeId'],
            'role' => $user['RoleName'],
            'isMaster' => $isMaster
        ]
    ]);
}


function setupPassword($data) {
    $userId = isset($data['user_id']) ? intval($data['user_id']) : 0;
    $newPassword = isset($data['new_password']) ? $data['new_password'] : '';
    $confirmPassword = isset($data['confirm_password']) ? $data['confirm_password'] : '';
    
    if ($newPassword !== $confirmPassword) {
        echo json_encode(['success' => false, 'message' => 'Passwords do not match']);
        return;
    }
    
    if (strlen($newPassword) < 4) {
        echo json_encode(['success' => false, 'message' => 'Password must be at least 4 characters']);
        return;
    }
    
    $hashedPassword = password_hash($newPassword, PASSWORD_BCRYPT);
    
    $conn = getSQLServer();
    
    $sql = "UPDATE SystemUsers SET NewLoginPassword = ? WHERE UserId = ?";
    $params = [$hashedPassword, $userId];
    $stmt = sqlsrv_query($conn, $sql, $params);
    
    if ($stmt) {
        $sql2 = "SELECT TOP 1 UserId, LoginName, RoleName, EmployeeId FROM SystemUsers WHERE UserId = ?";
        $stmt2 = sqlsrv_query($conn, $sql2, [$userId]);
        $user = sqlsrv_fetch_array($stmt2, SQLSRV_FETCH_ASSOC);
        
        $locations = [];
        $companies = [];
        $departments = [];

        $stmtLoc = sqlsrv_query($conn, "SELECT LocationId FROM UserLocations WHERE UserId = ?", [$userId]);
        while ($row = sqlsrv_fetch_array($stmtLoc, SQLSRV_FETCH_ASSOC)) {
            $locations[] = intval($row['LocationId']);
        }
        $locationsAssigned = !empty($locations);
        
        if (empty($locations)) {
            $stmtAllLoc = sqlsrv_query($conn, "SELECT LocationId FROM Locations");
            while ($row = sqlsrv_fetch_array($stmtAllLoc, SQLSRV_FETCH_ASSOC)) {
                $locations[] = intval($row['LocationId']);
            }
        }

        $stmtComp = sqlsrv_query($conn, "SELECT CompanyId FROM UserCompanies WHERE UserId = ?", [$userId]);
        while ($row = sqlsrv_fetch_array($stmtComp, SQLSRV_FETCH_ASSOC)) {
            $companies[] = intval($row['CompanyId']);
        }
        $companiesAssigned = !empty($companies);
        
        if (empty($companies)) {
            $stmtAllComp = sqlsrv_query($conn, "SELECT CompanyId FROM Companies");
            while ($row = sqlsrv_fetch_array($stmtAllComp, SQLSRV_FETCH_ASSOC)) {
                $companies[] = intval($row['CompanyId']);
            }
        }

        $stmtDept = sqlsrv_query($conn, "SELECT DepartmentId FROM UserDepartments WHERE UserId = ?", [$userId]);
        while ($row = sqlsrv_fetch_array($stmtDept, SQLSRV_FETCH_ASSOC)) {
            $departments[] = intval($row['DepartmentId']);
        }
        $departmentsAssigned = !empty($departments);
        
        if (empty($departments)) {
            $stmtAllDept = sqlsrv_query($conn, "SELECT DepartmentId FROM Departments");
            while ($row = sqlsrv_fetch_array($stmtAllDept, SQLSRV_FETCH_ASSOC)) {
                $departments[] = intval($row['DepartmentId']);
            }
        }

        $placeholderIds = [
            'designation' => getPlaceholderIds($conn, 'Designations', 'DesignationId', 'DesignationsName'),
            'department' => getPlaceholderIds($conn, 'Departments', 'DepartmentId', 'DepartmentFName'),
            'company' => getPlaceholderIds($conn, 'Companies', 'CompanyId', 'CompanyFName'),
            'shiftGroup' => getPlaceholderIds($conn, 'ShiftGroups', 'ShiftGroupId', 'ShiftGroupName'),
            'location' => getPlaceholderIds($conn, 'Locations', 'LocationId', 'LocationName'),
        ];

        // Master = koi bhi dimension (location/company/department) me explicit restriction nahi hai
        $isMaster = !$locationsAssigned && !$companiesAssigned && !$departmentsAssigned;
        
        $_SESSION['userId'] = $userId;
        $_SESSION['username'] = $user['LoginName'];
        $_SESSION['locations'] = $locations;
        $_SESSION['companies'] = $companies;
        $_SESSION['departments'] = $departments;
        $_SESSION['isMaster'] = $isMaster;
        $_SESSION['placeholderIds'] = $placeholderIds;
        
        echo json_encode([
            'success' => true,
            'message' => 'Password setup successful',
            'user' => [
                'id' => $user['UserId'],
                'username' => $user['LoginName'],
                'employee_id' => $user['EmployeeId'],
                'role' => $user['RoleName'],
                'isMaster' => $isMaster
            ]
        ]);
    } else {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to save password. Please try again.'
        ]);
    }
}


function resolveScope($conn, $input) {
    $loggedInUserId = intval($_SESSION['userId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        $targetUserId = intval($input['targetUserId'] ?? $input['subadmin_user_id'] ?? 0);

        if ($targetUserId <= 0) {
            $targetUserId = $loggedInUserId;
        }

        if ($targetUserId === $loggedInUserId) {
            return [
                'locations' => $_SESSION['locations'] ?? [],
                'companies' => $_SESSION['companies'] ?? [],
                'departments' => $_SESSION['departments'] ?? []
            ];
        }

        $locations = [];
        $companies = [];
        $departments = [];

        $stmtLoc = sqlsrv_query($conn, "SELECT LocationId FROM UserLocations WHERE UserId = ?", [$targetUserId]);

        while ($row = sqlsrv_fetch_array($stmtLoc, SQLSRV_FETCH_ASSOC)) {
            $locations[] = intval($row['LocationId']);
        }

        $stmtComp = sqlsrv_query($conn, "SELECT CompanyId FROM UserCompanies WHERE UserId = ?", [$targetUserId]);

        while ($row = sqlsrv_fetch_array($stmtComp, SQLSRV_FETCH_ASSOC)) {
            $companies[] = intval($row['CompanyId']);
        }

        $stmtDept = sqlsrv_query($conn, "SELECT DepartmentId FROM UserDepartments WHERE UserId = ?", [$targetUserId]);

        while ($row = sqlsrv_fetch_array($stmtDept, SQLSRV_FETCH_ASSOC)) {
            $departments[] = intval($row['DepartmentId']);
        }

        return [
            'locations' => $locations,
            'companies' => $companies,
            'departments' => $departments
        ];
    }

    return [
        'locations' => $_SESSION['locations'] ?? [],
        'companies' => $_SESSION['companies'] ?? [],
        'departments' => $_SESSION['departments'] ?? []
    ];
}


function computeShiftStats($employees, $logs, $deviceEmployeeStats, $employeesInAttendanceLogs, $dayFrom, $dayTo, $conn, $singlePunchData = []) {
    $shiftStats = [];
    $logKeyMap = [];

    foreach ($logs as $log) {
        $key = $log['empId'] . '_' . $log['date'];
        if (!isset($logKeyMap[$key])) {
            $logKeyMap[$key] = $log;
        }
    }

    $shiftLookup = [];
    foreach ($logs as $log) {
        $key = $log['empId'] . '_' . $log['date'];

        $shiftId = !empty($log['shiftId']) ? $log['shiftId'] : 3;
        $shiftName = $log['shiftName'] ?: 'No Shift';
        $shiftCode = $log['shiftCode'] ?: 'NS';

        $shiftLookup[$key] = [
            'shiftId'   => $shiftId,
            'shiftCode' => $shiftCode,
            'shiftName' => $shiftName
        ];

        if (!isset($shiftStats[$shiftId])) {
            $shiftStats[$shiftId] = [
                'shiftCode' => $shiftCode,
                'shiftName' => $shiftName,
                'total' => 0,
                'present' => 0,
                'weeklyOffPresent' => 0,
                'halfPresent' => 0,
                'weeklyOffHalfPresent' => 0,
                'weeklyOff' => 0,
                'singlePunch' => 0,
                'absent' => 0
            ];
        }
    }

    $rangeStart = new DateTime($dayFrom);
    $rangeEnd = new DateTime($dayTo);

    for ($d = clone $rangeStart; $d <= $rangeEnd; $d->modify('+1 day')) {
        $dateStr = $d->format('Y-m-d');

        foreach ($employees as $e) {
            $empId = $e['id'];
            $key = $empId . '_' . $dateStr;

            if (!isset($shiftLookup[$key])) {
                if (!empty($e['shiftId'])) {
                    $shiftId = $e['shiftId'];
                    $shiftName = $e['shift'];
                    $shiftCode = null;
                } else {
                    $shiftId = 3;
                    $shiftName = 'No Shift';
                    $shiftCode = 'NS';
                }
                
                if (!isset($shiftStats[$shiftId])) {
                    $shiftStats[$shiftId] = [
                        'shiftCode' => $shiftCode,
                        'shiftName' => $shiftName,
                        'total' => 0,
                        'present' => 0,
                        'weeklyOffPresent' => 0,
                        'halfPresent' => 0,
                        'weeklyOffHalfPresent' => 0,
                        'weeklyOff' => 0,
                        'singlePunch' => 0,
                        'absent' => 0
                    ];
                }

                $shiftStats[$shiftId]['total']++;
                $shiftStats[$shiftId]['absent']++;
                continue;
            }

            $shiftId = $shiftLookup[$key]['shiftId'];
            $shiftStats[$shiftId]['total']++;

            if (isset($singlePunchData[$key])) {
                $shiftStats[$shiftId]['singlePunch']++;
            } elseif (isset($logKeyMap[$key])) {
                $log = $logKeyMap[$key];
                $code = strtoupper(trim($log['detailedStatusCode'] ?? ''));
                $isWeeklyOff = intval($log['weeklyOff']) === 1;

                switch ($code) {
                    case 'P':
                        $shiftStats[$shiftId]['present']++;
                        break;
                    case '½PLD':
                    case 'L_CL':
                    case '½PCL':
                    case '½PLD(HO)':
                        $shiftStats[$shiftId]['halfPresent']++;
                        break;
                    case 'WO':
                        $shiftStats[$shiftId]['weeklyOff']++;
                        break;
                    case 'WOP':
                        if ($isWeeklyOff) {
                            $shiftStats[$shiftId]['weeklyOffPresent']++;
                        } else {
                            $shiftStats[$shiftId]['present']++;
                        }
                        break;
                    case '½PLD(WO)':
                        if ($isWeeklyOff) {
                            $shiftStats[$shiftId]['weeklyOffHalfPresent']++;
                        } else {
                            $shiftStats[$shiftId]['halfPresent']++;
                        }
                        break;
                    case 'A':
                    case 'ALD':
                    case 'WOA':
                        $shiftStats[$shiftId]['absent']++;
                        break;
                    default:
                        $shiftStats[$shiftId]['absent']++;
                        break;
                }
            } elseif (isset($deviceEmployeeStats[$key])) {
                $stat = $deviceEmployeeStats[$key];
                if (($stat['inCount'] ?? 0) >= 1 && ($stat['outCount'] ?? 0) >= 1) {
                    $shiftStats[$shiftId]['present']++;
                } else {
                    $shiftStats[$shiftId]['absent']++;
                }
            } else {
                $shiftStats[$shiftId]['absent']++;
            }
        }
    }

    $result = [];

    foreach ($shiftStats as $row) {
        $result[] = [
            'shiftCode' => $row['shiftCode'],
            'shiftName' => $row['shiftName'],
            'total' => $row['total'],
            'present' => $row['present'],
            'weeklyOffPresent' => $row['weeklyOffPresent'],
            'halfPresent' => $row['halfPresent'],
            'weeklyOffHalfPresent' => $row['weeklyOffHalfPresent'],
            'weeklyOff' => $row['weeklyOff'],
            'singlePunch' => $row['singlePunch'],
            'absent' => $row['absent'],
            'rate' => $row['total'] > 0 ? round(($row['present'] / $row['total']) * 100) : 0
        ];
    }

    return $result;
}


function getAllTeams($conn) {
    $teamMap = [];
    $stmt = sqlsrv_query($conn, "SELECT TeamId, TeamName FROM Team");
    if ($stmt) {
        while ($r = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $teamMap[intval($r['TeamId'])] = $r['TeamName'];
        }
    }
    return $teamMap;
}


function normalizeStatusCode($raw) {
    if ($raw === null) return '';
    
    $code = str_replace("\xC2\xA0", ' ', $raw);
    
    $code = preg_replace('/[\t\n\r]+/', ' ', $code);
    
    $code = preg_replace('/\s+/', ' ', $code);
    
    $code = strtoupper(trim($code));
    
    return $code;
}


function incrementAttendanceBucket(&$bucket, $groupKey, $status) {
    if ($groupKey === null || $groupKey === '') {
        $groupKey = 'Unknown';
    }
    if (!isset($bucket[$groupKey])) {
        $bucket[$groupKey] = [
            'total' => 0, 
            'present' => 0, 
            'halfPresent' => 0,
            'weeklyOffPresent' => 0, 
            'weeklyOffHalfPresent' => 0,
            'weeklyOff' => 0, 
            'singlePunch' => 0, 
            'absent' => 0
        ];
    }
    
    $bucket[$groupKey]['total']++;
    
    if (isset($bucket[$groupKey][$status])) {
        $bucket[$groupKey][$status]++;
    }
}


function resolveAgeGroup($dobRaw) {
    if (!$dobRaw) {
        return 'Under 18';
    }
    
    $age = (new DateTime())->diff(new DateTime($dobRaw))->y;
    
    if ($age < 18) {
        return 'Under 18';
    }
    if ($age < 25) {
        return 'Under 25';
    }
    if ($age < 35) {
        return '25–34';
    }
    if ($age < 45) {
        return '35–44';
    }
    if ($age < 55) {
        return '45–54';
    }
    if ($age < 60) {
        return '55–59';
    }
    return '60+';
}


// Shift detection
function findNearShiftPunch(array $employeePunches, string $empId, string $attendanceDate, array $shiftIds, array $shiftDetailsMap): ?array {
    $previousAttendanceDate = date('Y-m-d', strtotime($attendanceDate . ' -1 day'));
    $nextAttendanceDate = date('Y-m-d', strtotime($attendanceDate . ' +1 day'));

    $firstAttendanceDayPunch = null;
    foreach ($employeePunches as $punch) {
        $punchDate = $punch['dateTime']->format('Y-m-d');
        if ($punchDate !== $attendanceDate) {
            continue;
        }
        if ($firstAttendanceDayPunch === null || $punch['dateTime'] < $firstAttendanceDayPunch['dateTime']) {
            $firstAttendanceDayPunch = $punch;
        }
    }

    $firstNextDayPunch = null;
    foreach ($employeePunches as $punch) {
        $punchDate = $punch['dateTime']->format('Y-m-d');
        if ($punchDate !== $nextAttendanceDate) {
            continue;
        }
        if ($firstNextDayPunch === null || $punch['dateTime'] < $firstNextDayPunch['dateTime']) {
            $firstNextDayPunch = $punch;
        }
    }

    $firstOutBelongsToPreviousNight = false;
    if ($firstAttendanceDayPunch !== null && strtoupper($firstAttendanceDayPunch['direction']) === 'OUT') {
        $firstPunchTs = $firstAttendanceDayPunch['dateTime']->getTimestamp();
        foreach ($shiftIds as $sid) {
            if (!isset($shiftDetailsMap[$sid])) {
                continue;
            }

            $shift = $shiftDetailsMap[$sid];
            if (empty($shift['begin']) || empty($shift['end'])) {
                continue;
            }

            $beginMinutes = (int)substr($shift['begin'], 0, 2) * 60 + (int)substr($shift['begin'], 3, 2);
            $endMinutes = (int)substr($shift['end'], 0, 2) * 60 + (int)substr($shift['end'], 3, 2);
            $crossesMidnight = !empty($shift['flexiNextDay']) || ($endMinutes <= $beginMinutes);

            if (!$crossesMidnight) {
                continue;
            }

            $previousNightShiftEndTs = strtotime($attendanceDate . ' ' . $shift['end']);
            $previousNightWindowStart = $previousNightShiftEndTs - 3600;
            $previousNightWindowEnd = $previousNightShiftEndTs + 7200;

            if ($firstPunchTs >= $previousNightWindowStart && $firstPunchTs <= $previousNightWindowEnd) {
                $firstOutBelongsToPreviousNight = true;
                break;
            }
        }
    }

    foreach ($employeePunches as $punch) {
        $punchDate = $punch['dateTime']->format('Y-m-d');
        $punchTime = $punch['dateTime']->format('H:i:s');
        $direction = strtoupper($punch['direction']);
        $punchTs = $punch['dateTime']->getTimestamp();

        if ($punchDate === $attendanceDate && $direction === 'OUT' && $firstAttendanceDayPunch !== null && $punchTs === $firstAttendanceDayPunch['dateTime']->getTimestamp() && $firstOutBelongsToPreviousNight) {
            continue;
        }

        foreach ($shiftIds as $sid) {
            if (!isset($shiftDetailsMap[$sid])) {
                continue;
            }

            $shift = $shiftDetailsMap[$sid];
            if (empty($shift['begin']) || empty($shift['end'])) {
                continue;
            }

            $beginMinutes = (int)substr($shift['begin'], 0, 2) * 60 + (int)substr($shift['begin'], 3, 2);
            $endMinutes = (int)substr($shift['end'], 0, 2) * 60 + (int)substr($shift['end'], 3, 2);
            $crossesMidnight = !empty($shift['flexiNextDay']) || ($endMinutes <= $beginMinutes);
            $shiftBeginTs = strtotime($attendanceDate . ' ' . $shift['begin']);
            $shiftEndTsCurrent = strtotime($attendanceDate . ' ' . $shift['end']);
            $shiftEndTsNext = strtotime($nextAttendanceDate . ' ' . $shift['end']);

            if ($direction === 'OUT') {
                if ($punchDate === $attendanceDate) {
                    $windowStart = $shiftEndTsCurrent - 3600;
                    $windowEnd = $shiftEndTsCurrent + 7200;

                    if ($punchTs >= $windowStart && $punchTs <= $windowEnd) {
                        if ($crossesMidnight) {
                            continue;
                        }
                        return [
                            'direction' => 'out',
                            'time' => $punchTime,
                            'matchedShiftId' => $sid,
                            'shiftStart' => $shift['begin'],
                            'shiftEnd' => $shift['end'],
                            'shiftName' => $shift['name'] ?? null,
                        ];
                    }
                } else if ($punchDate === $nextAttendanceDate) {
                    if (!$crossesMidnight) {
                        continue;
                    }
                    if ($firstNextDayPunch === null) {
                        continue;
                    }

                    $firstPunchTs = $firstNextDayPunch['dateTime']->getTimestamp();
                    $firstPunchDirection = strtoupper($firstNextDayPunch['direction']);

                    if ($punchTs !== $firstPunchTs) {
                        continue;
                    }
                    if ($firstPunchDirection !== 'OUT') {
                        continue;
                    }

                    $windowStart = $shiftEndTsNext - 3600;
                    $windowEnd = $shiftEndTsNext + 7200;

                    if ($punchTs >= $windowStart && $punchTs <= $windowEnd) {
                        return [
                            'direction' => 'out',
                            'time' => $punchTime,
                            'matchedShiftId' => $sid,
                            'shiftStart' => $shift['begin'],
                            'shiftEnd' => $shift['end'],
                            'shiftName' => $shift['name'] ?? null,
                        ];
                    }
                }
            } else if ($direction === 'IN') {
                if ($punchDate !== $attendanceDate) {
                    continue;
                }

                $windowStart = $shiftBeginTs - 3600;
                $windowEnd = $shiftBeginTs + 3600;

                if ($punchTs >= $windowStart && $punchTs <= $windowEnd) {
                    return [
                        'direction' => 'in',
                        'time' => $punchTime,
                        'matchedShiftId' => $sid,
                        'shiftStart' => $shift['begin'],
                        'shiftEnd' => $shift['end'],
                        'shiftName' => $shift['name'] ?? null,
                    ];
                }
            }
        }
    }

    $nearestShift = null;
    $nearestDifference = PHP_INT_MAX;

    foreach ($employeePunches as $punch) {
        $punchDate = $punch['dateTime']->format('Y-m-d');
        $punchTime = $punch['dateTime']->format('H:i:s');
        $direction = strtoupper($punch['direction']);
        $punchTs = $punch['dateTime']->getTimestamp();

        if ($direction !== 'IN') {
            continue;
        }
        if ($punchDate !== $attendanceDate) {
            continue;
        }

        foreach ($shiftIds as $sid) {
            if (!isset($shiftDetailsMap[$sid])) {
                continue;
            }

            $shift = $shiftDetailsMap[$sid];
            if (empty($shift['begin']) || empty($shift['end'])) {
                continue;
            }

            $shiftReferenceTs = strtotime($attendanceDate . ' ' . $shift['begin']);
            $difference = abs($punchTs - $shiftReferenceTs);

            if ($difference < $nearestDifference) {
                $nearestDifference = $difference;
                $nearestShift = [
                    'direction' => 'in',
                    'time' => $punchTime,
                    'matchedShiftId' => $sid,
                    'shiftStart' => $shift['begin'],
                    'shiftEnd' => $shift['end'],
                    'shiftName' => $shift['name'] ?? null,
                ];
            }
        }
    }

    if ($nearestShift !== null) {
        return $nearestShift;
    }

    return null;
}


/**
 * Handle Dashboard Data Fetch (Employees, Logs, Counts)
 */
function handleDashboardData($input, $returnData = false) {
    $apiStart = microtime(true);
    if (isset($input['date_from']) && isset($input['date_to'])) {
        $dayFrom = $input['date_from'];
        $dayTo = $input['date_to'];
        $deviceFrom = (new DateTime($dayFrom))->modify('-2 day')->format('Y-m-d');
        $deviceTo = (new DateTime($dayTo))->modify('+1 day')->format('Y-m-d');
    } else {
        $month = isset($input['month']) ? intval($input['month']) : intval(date('n'));
        $year = isset($input['year']) ? intval($input['year']) : intval(date('Y'));
        $fromDay = isset($input['day_from']) ? intval($input['day_from']) : 1;
        $toDay = isset($input['day_to']) ? intval($input['day_to']) : date('t', strtotime("$year-$month-01"));
        $dayFrom = "$year-" . sprintf("%02d", $month) . "-" . sprintf("%02d", $fromDay);
        $dayTo = "$year-" . sprintf("%02d", $month) . "-" . sprintf("%02d", $toDay);
        $deviceFrom = (new DateTime($dayFrom))->modify('-2 day')->format('Y-m-d');
        $deviceTo = (new DateTime($dayTo))->modify('+1 day')->format('Y-m-d');
    }
    
    $deptName = isset($input['dept']) && $input['dept'] !== 'All' ? $input['dept'] : null;
    $compName = isset($input['company']) && $input['company'] !== 'All' ? $input['company'] : null;
    $shiftName = isset($input['shift']) && $input['shift'] !== 'All' ? $input['shift'] : null;
    $locationFilter = isset($input['location']) && $input['location'] !== 'All' ? $input['location'] : null;
    
    $conn = getSQLServer();

    $loggedInUserId = intval($_SESSION['userId'] ?? 0);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $targetUserId = intval($input['targetUserId'] ?? $input['subadmin_user_id'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        $targetUserId = $targetUserId > 0 ? $targetUserId : $loggedInUserId;
    } else {
        $targetUserId = $loggedInUserId;
    }
    
    $allTeams = getAllTeams($conn);

    $staffTeamId = null;
    $workerTeamId = null;
    $contractTeamId = null;
    $consultantTeamId = null;
    foreach ($allTeams as $tid => $tname) {
        if (strcasecmp(trim($tname ?? ''), 'Staff') === 0) $staffTeamId = $tid;
        if (strcasecmp(trim($tname ?? ''), 'Workmen') === 0) $workerTeamId = $tid;
        if (strcasecmp(trim($tname ?? ''), 'Contract') === 0) $contractTeamId = $tid;
        if (strcasecmp(trim($tname ?? ''), 'Consultant') === 0) $consultantTeamId = $tid;
    }

    $scope = resolveScope($conn, $input);
    
    $userLocations = $scope['locations'];
    $userCompanies = $scope['companies'];
    $userDepartments = $scope['departments'];

    $placeholderIds = $_SESSION['placeholderIds'] ?? [
        'designation' => [], 'department' => [], 'company' => [], 'shiftGroup' => [], 'location' => []
    ];


    $locationList = !empty($userLocations) ? implode(',', array_map('intval', $userLocations)) : '0';
    $companyList = !empty($userCompanies) ? implode(',', array_map('intval', $userCompanies)) : '0';
    $departmentList = !empty($userDepartments) ? implode(',', array_map('intval', $userDepartments)) : '0';

    if (isset($input['location_ids']) && $input['location_ids'] !== '') {
        $requestedLocationIds = json_decode($input['location_ids'], true);

        if (!is_array($requestedLocationIds) || empty($requestedLocationIds)) {
            $errorResponse = [
                'success' => false,
                'message' => 'Invalid or empty location IDs.'
            ];

            if ($returnData) {
                return $errorResponse;
            }

            echo json_encode($errorResponse);
            return;
        }

        $requestedLocationIds = array_values(array_unique(
            array_filter(
                array_map('intval', $requestedLocationIds),
                function ($id) {
                    return $id > 0;
                }
            )
        ));

        if (empty($requestedLocationIds)) {
            $errorResponse = [
                'success' => false,
                'message' => 'No valid locations selected.'
            ];

            if ($returnData) {
                return $errorResponse;
            }

            echo json_encode($errorResponse);
            return;
        }

        // Check that every requested location is within the user's permitted scope.
        $allowedLocationIds = array_map('intval', $userLocations);

        $unauthorizedIds = array_diff($requestedLocationIds, $allowedLocationIds);

        if (!empty($unauthorizedIds)) {
            $errorResponse = [
                'success' => false,
                'message' => 'Access denied for selected locations.'
            ];

            if ($returnData) {
                return $errorResponse;
            }

            echo json_encode($errorResponse);
            return;
        }

        $locationList = implode(',', $requestedLocationIds);

        $locationFilter = null;

        $selectedLocationIds = $requestedLocationIds;
    } else {
        $selectedLocationIds = array_map('intval', $userLocations);
    }

    // === NEW: shift group -> shift ids, and shift begin/end lookup ===
    $shiftGroupShiftIdsMap = [];
    $shiftGroupNameMap = [];
    $stmtShiftGroupShifts = sqlsrv_query($conn, "SELECT ShiftGroupId, ShiftIds, ShiftGroupName FROM ShiftGroups");
    if ($stmtShiftGroupShifts) {
        while ($r = sqlsrv_fetch_array($stmtShiftGroupShifts, SQLSRV_FETCH_ASSOC)) {
            $rawIds = $r['ShiftIds'] ?? '';
            $ids = array_filter(array_map('intval', explode(',', $rawIds)), function ($v) {
                return $v > 0;
            });
            $shiftGroupNameMap[intval($r['ShiftGroupId'])] = $r['ShiftGroupName'] ?? '';
            $shiftGroupShiftIdsMap[intval($r['ShiftGroupId'])] = array_values(array_unique($ids));
        }
    }

    $allShiftIdsNeeded = [];
    foreach ($shiftGroupShiftIdsMap as $ids) {
        foreach ($ids as $sid) {
            $allShiftIdsNeeded[$sid] = true;
        }
    }

    $shiftDetailsMap = [];
    if (!empty($allShiftIdsNeeded)) {
        $shiftIdList = implode(',', array_keys($allShiftIdsNeeded));
        $stmtShiftDetails = sqlsrv_query(
            $conn,
            "SELECT ShiftId, ShiftName, BeginTime, EndTime, IsFlexiShiftEndNextDay FROM Shifts WITH (NOLOCK) WHERE ShiftId IN ($shiftIdList)"
        );
        if ($stmtShiftDetails) {
            while ($r = sqlsrv_fetch_array($stmtShiftDetails, SQLSRV_FETCH_ASSOC)) {
                $beginRaw = $r['BeginTime'];
                $endRaw = $r['EndTime'];
                $shiftDetailsMap[(int)$r['ShiftId']] = [
                    'begin' => $beginRaw ? (is_object($beginRaw) ? $beginRaw->format('H:i:s') : $beginRaw) : null,
                    'end' => $endRaw ? (is_object($endRaw) ? $endRaw->format('H:i:s') : $endRaw) : null,
                    'flexiNextDay' => !empty($r['IsFlexiShiftEndNextDay']),
                    'name' => $r['ShiftName'] ?? null, 
                ];
            }
        }
    }

    $locationNameMap = [];
    $stmtLocNames = sqlsrv_query($conn, "SELECT LocationId, LocationName FROM Locations WITH (NOLOCK) WHERE LocationId IN ($locationList)");
    if ($stmtLocNames) {
        while ($row = sqlsrv_fetch_array($stmtLocNames, SQLSRV_FETCH_ASSOC)) {
            $locationNameMap[intval($row['LocationId'])] = $row['LocationName'];
        }
    }

    $locationMachineMap = [];
    $stmtMachines = sqlsrv_query($conn, "SELECT LocationId, TotalMachines FROM LocationMachineStdCount WITH (NOLOCK) WHERE LocationId IN ($locationList) AND UserId = ?", [$targetUserId]);
    if ($stmtMachines) {
        while ($row = sqlsrv_fetch_array($stmtMachines, SQLSRV_FETCH_ASSOC)) {
            $locationMachineMap[(int)$row['LocationId']] = (int)$row['TotalMachines'];
        }
    }

    $locationScope = [
        'count' => count($selectedLocationIds),
        'locations' => array_map(function ($locId) use ($locationNameMap) {
            return [
                'locationId' => intval($locId),
                'locationName' => $locationNameMap[intval($locId)] ?? ('Location ' . $locId)
            ];
        }, $selectedLocationIds)
    ];

    $zoneMap = [];
    
    $stmt = sqlsrv_query($conn, "SELECT ZoneId, ZoneName FROM Zones WITH (NOLOCK)");

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $zoneName = strtoupper(trim($row['ZoneName'] ?? ''));

        switch ($zoneName) {
            case 'CONTRACTOR':
                $category = 'CONTRACTOR';
                break;

            case 'ONROLL':
                $category = 'ON-ROLL';
                break;
            
            case 'CC':
                $category = 'CC';
                break;

            case 'OUTSOURCE':
                $category = 'OUTSOURCE';
                break;
                
            default:
                $category = 'OTHER';
                break;
        }

        $zoneMap[(int)$row['ZoneId']] = $category;
    }

    $employeeStart = microtime(true);

    $sqlEmp = "SELECT E.EmployeeId, E.CompanyId, E.DepartmentId, E.Location AS locationId, E.ShiftGroupId, E.EmployeeName, E.EmployeeCode, E.Gender, E.DOB, E.CategoryId, E.Designation, E.DOJ, E.DOR, E.Status, E.Team, C.ZoneId, DG.DesignationsName AS DesignationName, ISNULL(DG.SortOrder, 0) AS designationSortOrder, ISNULL(DG.SortOrder, 0) AS designationGlobalSortOrder, C.CompanyFName AS company, C.CompanyeMail AS companyEmail, D.DepartmentFName AS dept, D.std_hc FROM Employees E WITH (NOLOCK) LEFT JOIN Companies C WITH (NOLOCK) ON E.CompanyId = C.CompanyId LEFT JOIN Departments D WITH (NOLOCK) ON E.DepartmentId = D.DepartmentId LEFT JOIN Designations DG WITH (NOLOCK) ON E.Designation = DG.DesignationId WHERE E.RecordStatus = 1 AND E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList) AND (
    (E.DOJ <= ? AND (E.Status = 'Working' OR (E.Status = 'Resigned' AND E.DOR > ?))) OR (E.DOJ <= ? AND (E.Status = 'Working' OR (E.Status = 'Resigned' AND E.DOR > ?))))";

    $dashboardToday = date('Y-m-d');

    $paramsEmp = [$dayTo, $dayTo, $dashboardToday, $dashboardToday];

    $sqlEmp .= " ORDER BY CASE WHEN C.SortOrder IS NULL THEN 1 ELSE 0 END, C.SortOrder ASC, CASE WHEN D.SortOrder IS NULL THEN 1 ELSE 0 END, D.SortOrder ASC, E.EmployeeName ASC";

    $queryStart = microtime(true);
    $stmtEmp = sqlsrv_query($conn, $sqlEmp, $paramsEmp);
    $queryTime = round((microtime(true) - $queryStart) * 1000, 2);
    
    $employees = [];
    $dashboardEmployees = [];
    $staffEmpIds = [];
    $workerEmpIds = [];
    $contractEmpIds = [];
    $consultantEmpIds = [];
    $employeeLocationIds = [];  
    
    $employeeLoopStart = microtime(true);
    $employeeRowsFetched = 0;

    if ($stmtEmp) {
        while ($row = sqlsrv_fetch_array($stmtEmp, SQLSRV_FETCH_ASSOC)) {
            $employeeRowsFetched++;

            $doj = $row['DOJ'] ? $row['DOJ']->format('Y-m-d') : null;
            $dor = $row['DOR'] ? $row['DOR']->format('Y-m-d') : null;
            $status = trim($row['Status'] ?? '');
  
            $isAttendanceEmployee = $doj !== null && $doj <= $dayTo && (
                ($status === 'Working' && ($dor === null || $dor >= $dayTo)) ||
                ($status === 'Resigned' && $dor !== null && $dor >= $dayTo)
            );

            $isDashboardEmployee = $doj !== null && $doj <= $dashboardToday && (
                ($status === 'Working' && ($dor === null || $dor >= $dashboardToday)) ||
                ($status === 'Resigned' && $dor !== null && $dor >= $dashboardToday)
            );

            if (!$isAttendanceEmployee && !$isDashboardEmployee) {
                continue;
            }

            $empId = (string)$row['EmployeeId'];
            $teamId = isset($row['Team']) ? (int)$row['Team'] : null;
            $teamName = $allTeams[$teamId] ?? 'No Team';

            $deptId = (int)$row['DepartmentId'];
            $designationId = (int)$row['Designation'];
            $locationId = (int)$row['locationId'];

            $shiftGroupId = (int)$row['ShiftGroupId'];
            $categoryId = (int)$row['CategoryId'];

            $companyCategory = $zoneMap[(int)$row['ZoneId']] ?? 'OTHER';

            $genderRaw = trim($row['Gender'] ?? '');
            $gender = strtoupper($genderRaw);

            $emp = [
                'id' => $empId,
                'code' => $row['EmployeeCode'],
                'name' => $row['EmployeeName'],
                'dob' => $row['DOB'] ? $row['DOB']->format('Y-m-d') : null,
                'dobRaw' => $row['DOB'] ? $row['DOB']->format('Y-m-d') : null,
                'gender' => ($gender === 'MALE' || $gender === 'M') ? 'Male' : 'Female',
                'genderRaw' => $genderRaw,
                'dept' => $row['dept'] ?: ('Dept ' . $deptId),
                'deptId' => $deptId,
                'std_hc' => (int)$row['std_hc'],
                'company' => $row['company'] ?: 'Unknown',
                'companyEmail' => $row['companyEmail'] ?? null,
                'companyCategory' => $companyCategory,
                'categoryId' => $categoryId,
                'categoryIdRaw' => $row['CategoryId'],
                'designationId' => $designationId,
                'designationRaw' => $row['Designation'],
                'designation' => $row['DesignationName'] ?: 'Staff',
                'designationNameRaw' => $row['DesignationName'],
                'designationSortOrder' => (int)($row['designationSortOrder'] ?? 0),
                'designationGlobalSortOrder' => (int)($row['designationGlobalSortOrder'] ?? 0),
                'shiftGroupId' => $shiftGroupId,
                'shiftGroupName' => $shiftGroupNameMap[$shiftGroupId] ?? 'No Shift Group',
                'shiftId' => null,
                'shift' => null,
                'shiftStart' => null,
                'shiftEnd' => null,
                'locationId' => $locationId,
                'location' => $locationNameMap[$locationId] ?? 'Head Office',
                'doj' => $row['DOJ'] ? $row['DOJ']->format('Y-m-d') : null,
                'dor' => $row['DOR'] ? $row['DOR']->format('Y-m-d') : null,
                'team' => $teamId,
                'teamName' => $teamName,
            ];

            if ($isAttendanceEmployee) {
                $employees[] = $emp;

                $employeeLocationIds[$locationId] = true;

                if ($teamId === $staffTeamId) {
                    $staffEmpIds[$empId] = true;
                } elseif ($teamId === $workerTeamId) {
                    $workerEmpIds[$empId] = true;
                } elseif ($teamId === $contractTeamId) {
                    $contractEmpIds[$empId] = true;
                } elseif ($teamId === $consultantTeamId) {
                    $consultantEmpIds[$empId] = true;
                }
            }

            if ($isDashboardEmployee) {
                $dashboardEmployees[] = $emp;
            }
        }
    }

    $employeeLoopTime = round((microtime(true) - $employeeLoopStart) * 1000, 2);

    $employeeLocationList = !empty($employeeLocationIds) ? implode(',', array_keys($employeeLocationIds)) : '0';

    $employeeTime = round((microtime(true) - $employeeStart) * 1000, 2);

    // department as per location headcount
    $deptNameMap = [];
    $deptSortOrderMap = [];
    $deptLocHcMap = [];

    $sqlDeptLocHc = "SELECT DL.DepartmentId, DL.LocationId, DL.StandardHeadCount, D.DepartmentFName, D.SortOrder FROM DepartmentLocationHeadCount DL WITH (NOLOCK) INNER JOIN Departments D WITH (NOLOCK) ON DL.DepartmentId = D.DepartmentId WHERE DL.UserId = ? AND DL.LocationId IN ($locationList) AND DL.DepartmentId IN ($departmentList)";

    $stmtDeptLocHc = sqlsrv_query($conn, $sqlDeptLocHc, [$targetUserId]);

    if ($stmtDeptLocHc) {
        while ($row = sqlsrv_fetch_array($stmtDeptLocHc, SQLSRV_FETCH_ASSOC)) {
            if ($row['StandardHeadCount'] !== null) {
                $deptId = (int)$row['DepartmentId'];
                $locId = (int)$row['LocationId'];
                $deptLocHcMap[$deptId][$locId] = (int)$row['StandardHeadCount'];
                $deptNameMap[$deptId] = $row['DepartmentFName'];
                $deptSortOrderMap[$deptId] = $row['SortOrder'];
            }
        }
    }
    
    $resignedJoinedStart = microtime(true);

    $resignedEmployees = [];

    $sqlResigned = "SELECT E.EmployeeId, E.CategoryId, E.Team, E.Location AS locationId, E.EmployeeName, E.ShiftGroupId, E.EmployeeCode, E.Gender, E.DOB, E.Designation, DG.DesignationsName AS DesignationName, C.CompanyFName AS company, D.DepartmentFName AS dept, C.ZoneId, E.DOJ, E.DOR, E.Status FROM Employees E WITH (NOLOCK) LEFT JOIN Companies C WITH (NOLOCK) ON E.CompanyId = C.CompanyId LEFT JOIN Departments D WITH (NOLOCK) ON E.DepartmentId = D.DepartmentId LEFT JOIN Designations DG WITH (NOLOCK) ON E.Designation = DG.DesignationId WHERE E.RecordStatus = 1 AND E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList) AND E.Status = 'Resigned' AND E.DOR >= ? AND E.DOR <= ?";

    $paramsResigned = [$dayFrom, $dayTo];

    if ($deptName) {
        $sqlResigned .= " AND D.DepartmentFName = ?";
        $paramsResigned[] = $deptName;
    }

    if ($compName) {
        $sqlResigned .= " AND C.CompanyFName = ?";
        $paramsResigned[] = $compName;
    }

    if ($locationFilter) {

        $locationId = array_search($locationFilter, $locationNameMap);

        if ($locationId !== false) {
            $sqlResigned .= " AND E.Location = ?";
            $paramsResigned[] = $locationId;
        }
    }

    $sqlResigned .= " ORDER BY CASE WHEN C.SortOrder IS NULL THEN 1 ELSE 0 END, C.SortOrder ASC, CASE WHEN D.SortOrder IS NULL THEN 1 ELSE 0 END, D.SortOrder ASC, E.EmployeeName ASC";

    $resignedQueryStart = microtime(true);
    $stmtResigned = sqlsrv_query($conn, $sqlResigned, $paramsResigned);
    $resignedQueryTime = round((microtime(true) - $resignedQueryStart) * 1000, 2);
    
    if ($stmtResigned) {
        while ($row = sqlsrv_fetch_array($stmtResigned, SQLSRV_FETCH_ASSOC)) {
            $empId = (string)$row['EmployeeId'];
            $teamId = isset($row['Team']) ? (int)$row['Team'] : null;
            $teamName = $allTeams[$teamId] ?? 'No Team';
            $designationId = (int)$row['Designation'];
            $shiftGroupId = (int)$row['ShiftGroupId'];
            $categoryId = (int)$row['CategoryId'];
            $locationId = (int)$row['locationId'];
            $genderRaw = trim($row['Gender'] ?? '');
            $gender = strtoupper($genderRaw);
            $companyCategory = $zoneMap[(int)$row['ZoneId']] ?? 'OTHER';

            $resignedEmployees[] = [
                'id' => $empId,
                'code' => $row['EmployeeCode'],
                'name' => $row['EmployeeName'],
                'dob' => $row['DOB'] ? $row['DOB']->format('Y-m-d') : null,
                'gender' => ($gender === 'MALE' || $gender === 'M') ? 'Male' : 'Female',
                'dept' => $row['dept'] ?: ('Dept ' . $row['DepartmentId']),
                'company' => $row['company'] ?: 'Unknown',
                'companyCategory' => $companyCategory,
                'categoryId' => $categoryId,
                'team' => $teamId,
                'teamName' => $teamName,
                'designationId' => $designationId,
                'designation' => $row['DesignationName'] ?: 'Staff',
                'shiftGroupName' => $shiftGroupNameMap[$shiftGroupId] ?? 'No Shift Group',
                'locationId' => $locationId,
                'location' => $locationNameMap[$locationId] ?? 'Head Office',
                'status' => 'Resigned',
                'doj' => $row['DOJ'] ? $row['DOJ']->format('Y-m-d') : null,
                'dor' => $row['DOR'] ? $row['DOR']->format('Y-m-d') : null
            ];
        }
    }

    $newJoinedEmployees = [];

    $sqlNewJoined = "SELECT E.EmployeeId, E.Location AS locationId, E.CategoryId, E.Team, E.ShiftGroupId, E.EmployeeName, E.EmployeeCode, E.Gender, E.DOB, E.Designation, DG.DesignationsName AS DesignationName, C.CompanyFName AS company, C.ZoneId, D.DepartmentFName AS dept, E.DOJ, E.DOR, E.Status FROM Employees E WITH (NOLOCK) LEFT JOIN Companies C WITH (NOLOCK) ON E.CompanyId = C.CompanyId LEFT JOIN Departments D WITH (NOLOCK) ON E.DepartmentId = D.DepartmentId LEFT JOIN Designations DG WITH (NOLOCK) ON E.Designation = DG.DesignationId WHERE E.RecordStatus = 1 AND E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList) AND E.DOJ >= ? AND E.DOJ <= ?";

    $paramsNewJoined = [$dayFrom, $dayTo];
    if ($deptName) { 
        $sqlNewJoined .= " AND D.DepartmentFName = ?"; 
        $paramsNewJoined[] = $deptName; 
    }
    if ($compName) { 
        $sqlNewJoined .= " AND C.CompanyFName = ?"; 
        $paramsNewJoined[] = $compName; 
    }
    if ($locationFilter) {
        $locationId = array_search($locationFilter, $locationNameMap);
        if ($locationId !== false) {
            $sqlNewJoined .= " AND E.Location = ?";
            $paramsNewJoined[] = $locationId;
        }
    }

    $sqlNewJoined .= " ORDER BY CASE WHEN C.SortOrder IS NULL THEN 1 ELSE 0 END, C.SortOrder ASC, CASE WHEN D.SortOrder IS NULL THEN 1 ELSE 0 END, D.SortOrder ASC, E.EmployeeName ASC";

    $newJoinedQueryStart = microtime(true);
    $stmtNewJoined = sqlsrv_query($conn, $sqlNewJoined, $paramsNewJoined);
    $newJoinedQueryTime = round((microtime(true) - $newJoinedQueryStart) * 1000, 2);

    if ($stmtNewJoined) {
        while ($row = sqlsrv_fetch_array($stmtNewJoined, SQLSRV_FETCH_ASSOC)) {
            $empId = (string)$row['EmployeeId'];
            $teamId = isset($row['Team']) ? (int)$row['Team'] : null;
            $teamName = $allTeams[$teamId] ?? 'No Team';
            $designationId = (int)$row['Designation'];
            $shiftGroupId = (int)$row['ShiftGroupId'];
            $categoryId = (int)$row['CategoryId'];
            $locationId = (int)$row['locationId'];
            $genderRaw = trim($row['Gender'] ?? '');
            $gender = strtoupper($genderRaw);
            $companyCategory = $zoneMap[(int)$row['ZoneId']] ?? 'OTHER';

            $newJoinedEmployees[] = [
                'id' => $empId,
                'code' => $row['EmployeeCode'],
                'name' => $row['EmployeeName'],
                'dob' => $row['DOB'] ? $row['DOB']->format('Y-m-d') : null,
                'gender' => ($gender === 'MALE' || $gender === 'M') ? 'Male' : 'Female',
                'dept' => $row['dept'] ?: ('Dept ' . $row['DepartmentId']),
                'company' => $row['company'] ?: 'Unknown',
                'companyCategory' => $companyCategory,
                'categoryId' => $categoryId,
                'team' => $teamId,
                'teamName' => $teamName,
                'designationId' => $designationId,
                'designation' => $row['DesignationName'] ?: 'Staff',
                'shiftGroupName' => $shiftGroupNameMap[$shiftGroupId] ?? 'No Shift Group',
                'locationId' => $locationId,
                'location' => $locationNameMap[$locationId] ?? 'Head Office',
                'status' => $row['Status'] ?: 'Working',
                'doj' => $row['DOJ'] ? $row['DOJ']->format('Y-m-d') : null,
                'dor' => $row['DOR'] ? $row['DOR']->format('Y-m-d') : null
            ];
        }
    }

    $resignedJoinedTime = round((microtime(true) - $resignedJoinedStart) * 1000, 2);

    $allTableNames = [];
    $stmtAllTables = sqlsrv_query($conn, "SELECT name FROM sys.tables WHERE name LIKE 'AttendanceLogs_%' OR name LIKE 'DeviceLogs_%'");
    if ($stmtAllTables) {
        while ($rowT = sqlsrv_fetch_array($stmtAllTables, SQLSRV_FETCH_ASSOC)) {
            $allTableNames[$rowT['name']] = true;
        }
    }

    $attendanceStart = microtime(true);

    $attendanceQueryTime = 0;
    $attendanceLoopTime = 0;

    $logs = [];
    $attendanceRowsFetched = 0;

    $curDate = new DateTime(date('Y-m-01', strtotime($dayFrom)));
    $endDate = new DateTime(date('Y-m-01', strtotime($dayTo)));

    while ($curDate <= $endDate) {
        $m = (int)$curDate->format('n');
        $y = (int)$curDate->format('Y');

        $logTable = "AttendanceLogs_{$m}_{$y}";
        $tableExists = false;
        if (!isset($allTableNames[$logTable])) {
            $logTable = "AttendanceLogs_" . sprintf("%02d", $m) . "_{$y}";
        }
        $tableExists = isset($allTableNames[$logTable]);

        if ($tableExists) {
            $sqlLogs = "SELECT A.EmployeeId, A.AttendanceDate, A.InTime, A.OutTime, A.Status, A.DetailedStatus, A.DetailedStatusCode, A.Duration, A.LateBy, A.EarlyBy, A.ComplinFreeLateBy, A.ComplinFreeEarlyBy, A.Present, A.Absent, A.WeeklyOff, A.Holiday, A.IsOnLeave, A.IsPartialDay, A.MissedInPunch, A.MissedOutPunch, A.PunchRecords, A.ReportPunchRecords, A.PunchDirections, A.ShiftId, A.InDeviceId, A.OutDeviceId, A.PunchDevicesName, A.LastUpdatedOn, S.ShiftCode, S.ShiftName, S.BeginTime, S.EndTime FROM $logTable A WITH (NOLOCK) INNER JOIN Employees E WITH (NOLOCK) ON A.EmployeeId = E.EmployeeId LEFT JOIN Shifts S WITH (NOLOCK) ON A.ShiftId = S.ShiftId LEFT JOIN Departments D WITH (NOLOCK) ON E.DepartmentId = D.DepartmentId LEFT JOIN Companies C WITH (NOLOCK) ON E.CompanyId = C.CompanyId WHERE E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList) AND A.AttendanceDate >= '$dayFrom' AND A.AttendanceDate <= '$dayTo 23:59:59' AND (E.Status = 'Working' OR (E.Status = 'Resigned' AND E.DOR > ?))";

            $paramsLogs = [$dayTo];

            if ($deptName) {
                $sqlLogs .= " AND D.DepartmentFName = ?";
                $paramsLogs[] = $deptName;
            }

            if ($compName) {
                $sqlLogs .= " AND C.CompanyFName = ?";
                $paramsLogs[] = $compName;
            }

            if ($locationFilter) {
                $locationId = array_search($locationFilter, $locationNameMap);
                if ($locationId !== false) {
                    $sqlLogs .= " AND E.Location = ?";
                    $paramsLogs[] = $locationId;
                }
            }

            $attendanceQueryStart = microtime(true);

            $stmtLogs = sqlsrv_query($conn, $sqlLogs, $paramsLogs);

            $attendanceQueryTime += (microtime(true) - $attendanceQueryStart) * 1000;

            $attendanceLoopStart = microtime(true);
            
            if ($stmtLogs) {
                while ($row = sqlsrv_fetch_array($stmtLogs, SQLSRV_FETCH_ASSOC)) {
                    $attendanceRowsFetched++;
                
                    $empId = (string)$row['EmployeeId'];
                    $attendanceDate = $row['AttendanceDate'];
                    $inTime = $row['InTime'];
                    $outTime = $row['OutTime'];
                    $beginTime = $row['BeginTime'];
                    $endTime = $row['EndTime'];
                    $lastUpdated = $row['LastUpdatedOn'];
                    $status = $row['Status'] ?: 'Absent';
                    $present = (float)$row['Present'];
                    $absent = (float)$row['Absent'];
                    $weeklyOff = (int)$row['WeeklyOff'];
                    $holiday = (int)$row['Holiday'];
                    $isOnLeave = (int)$row['IsOnLeave'];
                    $isPartialDay = (int)$row['IsPartialDay'];
                    $lateBy = (int)$row['LateBy'];
                    $earlyBy = (int)$row['EarlyBy'];
                    $missedInPunch = (int)$row['MissedInPunch'];
                    $missedOutPunch = (int)$row['MissedOutPunch'];
                    $shiftId = (int)$row['ShiftId'];
                    $inDeviceId = (int)($row['InDeviceId'] ?? 0);
                    $outDeviceId = (int)($row['OutDeviceId'] ?? 0);
                    $hoursWorked = round(((float)$row['Duration']) / 60, 2);
                    $detailedStatus = trim($row['DetailedStatus'] ?? '');
                    $detailedStatusCode = strtoupper(trim($row['DetailedStatusCode'] ?? ''));
                    $punchRecords = trim($row['PunchRecords'] ?? '');
                    $reportPunchRecords = trim($row['ReportPunchRecords'] ?? '');
                    $punchDirections = trim($row['PunchDirections'] ?? '');
                    $punchDevicesName = trim($row['PunchDevicesName'] ?? '');

                    $logs[] = [
                        'empId' => $empId,
                        'date' => $attendanceDate ? $attendanceDate->format('Y-m-d') : null,
                        'inTime' => $inTime ? (is_object($inTime) ? $inTime->format('H:i:s') : $inTime) : null,
                        'outTime' => $outTime ? (is_object($outTime) ? $outTime->format('H:i:s') : $outTime) : null,
                        'status' => $status,
                        'detailedStatus' => $detailedStatus,
                        'detailedStatusCode' => $detailedStatusCode,
                        'present' => $present,
                        'absent' => $absent,
                        'weeklyOff' => $weeklyOff,
                        'holiday' => $holiday,
                        'isOnLeave' => $isOnLeave,
                        'isPartialDay' => $isPartialDay,
                        'hoursWorked' => $hoursWorked,
                        'lateBy' => $lateBy,
                        'earlyBy' => $earlyBy,
                        'missedInPunch' => $missedInPunch,
                        'missedOutPunch' => $missedOutPunch,
                        'punchRecords' => $punchRecords,
                        'reportPunchRecords' => $reportPunchRecords,
                        'punchDirections' => $punchDirections,
                        'shiftId' => $shiftId,
                        'shiftName' => $row['ShiftName'],
                        'shiftCode' => $row['ShiftCode'],
                        'shiftStart' => $beginTime ? (is_object($beginTime) ? $beginTime->format('H:i') : $beginTime) : null,
                        'shiftEnd' => $endTime ? (is_object($endTime) ? $endTime->format('H:i') : $endTime) : null,
                        'inDeviceId' => $inDeviceId,
                        'outDeviceId' => $outDeviceId,
                        'punchDevicesName' => $punchDevicesName,
                        'lastUpdatedOn' => $lastUpdated ? (is_object($lastUpdated) ? $lastUpdated->format('Y-m-d H:i:s') : $lastUpdated) : null,
                        'isManualPunch' => ($inDeviceId === 5 || $outDeviceId === 5) ? 1 : 0,
                    ];
                }
            }
        }

        $attendanceLoopTime += (microtime(true) - $attendanceLoopStart) * 1000;

        $curDate->modify('+1 month');
    }

    $attendanceTime = round((microtime(true) - $attendanceStart) * 1000, 2);

    // 3. Device Counts
    $deviceStart = microtime(true);

    $deviceEmployeeStats = [];
    $counts = ['in' => 0, 'out' => 0];
    $devTables = [];

    $curDate = new DateTime(date('Y-m-01', strtotime($deviceFrom)));
    $endDate = new DateTime(date('Y-m-01', strtotime($deviceTo)));
    
    while ($curDate <= $endDate) {
        $m = (int)$curDate->format('n');
        $y = (int)$curDate->format('Y');

        $devTable = "DeviceLogs_{$m}_{$y}";
        $tableExists = false;
        if (!isset($allTableNames[$devTable])) {
            $devTable = "DeviceLogs_" . sprintf("%02d", $m) . "_{$y}";
        }

        $tableExists = isset($allTableNames[$devTable]);

        if ($tableExists) {
            $devTables[] = $devTable;

            $sqlDevRaw = "SELECT D.AttDirection, D.LogDate, CAST(D.LogDate AS DATE) AS PunchDate, E.EmployeeId FROM $devTable D WITH (NOLOCK) INNER JOIN Employees E WITH (NOLOCK) ON D.UserId = E.EmployeeCodeInDevice LEFT JOIN Departments De WITH (NOLOCK) ON E.DepartmentId = De.DepartmentId LEFT JOIN Companies C WITH (NOLOCK) ON E.CompanyId = C.CompanyId LEFT JOIN Locations L WITH (NOLOCK) ON E.Location = L.LocationId WHERE E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList) AND D.LogDate >= '$deviceFrom' AND D.LogDate <= '$deviceTo 23:59:59' AND (E.Status = 'Working' OR (E.Status = 'Resigned' AND E.DOR > ?)) AND E.RecordStatus = 1";

            $paramsDevRaw = [$dayTo];

            if ($deptName) {
                $sqlDevRaw .= " AND De.DepartmentFName = ?";
                $paramsDevRaw[] = $deptName;
            }

            if ($compName) {
                $sqlDevRaw .= " AND C.CompanyFName = ?";
                $paramsDevRaw[] = $compName;
            }

            if ($locationFilter) {
                $sqlDevRaw .= " AND L.LocationName = ?";
                $paramsDevRaw[] = $locationFilter;
            }

            $stmtDevRaw = sqlsrv_query($conn, $sqlDevRaw, $paramsDevRaw);

            if ($stmtDevRaw) {
                while ($row = sqlsrv_fetch_array($stmtDevRaw, SQLSRV_FETCH_ASSOC)) {
                    $dir = trim($row['AttDirection'] ?? '');
                    $isIn = (strcasecmp($dir, 'in') == 0 || $dir === '0');
                    $isOut = (strcasecmp($dir, 'out') == 0 || $dir === '1');

                    $empId = (string)$row['EmployeeId'];

                    $rowDateStr = $row['LogDate']->format('Y-m-d');

                    // if ($rowDateStr < $dayFrom || $rowDateStr > $dayTo) {
                        // continue;
                    // }

                    $key = $empId . '_' . $rowDateStr;

                    if (!isset($deviceEmployeeStats[$key])) {
                        $deviceEmployeeStats[$key] = [
                            'punchCount' => 0,
                            'inCount' => 0,
                            'outCount' => 0,
                            'firstIn' => null,
                            'lastOut' => null,
                            'punches' => [],
                            'firstPunch' => $row['LogDate'],
                            'lastPunch' => $row['LogDate']
                        ];
                    }

                    $deviceEmployeeStats[$key]['punchCount']++;

                    $deviceEmployeeStats[$key]['punches'][] = [
                        'dateTime' => clone $row['LogDate'],
                        'direction' => strtoupper(trim($row['AttDirection'])),
                    ];

                    if ($isIn) {
                        $deviceEmployeeStats[$key]['inCount']++;
                        if ($deviceEmployeeStats[$key]['firstIn'] === null || $row['LogDate'] < $deviceEmployeeStats[$key]['firstIn']) {
                            $deviceEmployeeStats[$key]['firstIn'] = $row['LogDate'];
                        }
                    }

                    if ($isOut) {
                        $deviceEmployeeStats[$key]['outCount']++;
                        if ($deviceEmployeeStats[$key]['lastOut'] === null || $row['LogDate'] > $deviceEmployeeStats[$key]['lastOut']) {
                            $deviceEmployeeStats[$key]['lastOut'] = $row['LogDate'];
                        }
                    }

                    if ($row['LogDate'] < $deviceEmployeeStats[$key]['firstPunch']) {
                        $deviceEmployeeStats[$key]['firstPunch'] = $row['LogDate'];
                    }

                    if ($row['LogDate'] > $deviceEmployeeStats[$key]['lastPunch']) {
                        $deviceEmployeeStats[$key]['lastPunch'] = $row['LogDate'];
                    }
                }
            }
        }

        $curDate->modify('+1 month');
    }

    $deviceTime = round((microtime(true) - $deviceStart) * 1000, 2);

    $empShiftFromLogs = [];
    $employeesInAttendanceLogs = [];
    $presentRecordCount = 0;

    foreach ($logs as $log) {
        if (!empty($log['shiftId']) && !isset($empShiftFromLogs[$log['empId']])) {
            $empShiftFromLogs[$log['empId']] = [
                'shiftId' => $log['shiftId'],
                'shift' => $log['shiftName'],
                'shiftStart' => $log['shiftStart'],
                'shiftEnd' => $log['shiftEnd'],
            ];
        }

        $key = $log['empId'] . '_' . $log['date'];
        $employeesInAttendanceLogs[$key] = true;

        if ((float)$log['present'] == 1 && (float)$log['absent'] == 0) {
            $presentRecordCount++;
        }
    }
    
    $filteredEmployees = [];
    $NewFilteredEmployees = [];

    if ($shiftName) {
        $staffEmpIds = [];
        $workerEmpIds = [];
        $contractEmpIds = [];
        $consultantEmpIds = [];
    }

    foreach ($employees as $emp) {
        if (isset($empShiftFromLogs[$emp['id']])) {
            $emp['shiftId'] = $empShiftFromLogs[$emp['id']]['shiftId'];
            $emp['shift'] = $empShiftFromLogs[$emp['id']]['shift'];
            $emp['shiftStart'] = $empShiftFromLogs[$emp['id']]['shiftStart'];
            $emp['shiftEnd'] = $empShiftFromLogs[$emp['id']]['shiftEnd'];
        }

        if ($shiftName && $emp['shift'] !== $shiftName) {
            continue;
        }

        if ($deptName && $emp['dept'] !== $deptName) {
            continue;
        }

        if ($compName && $emp['company'] !== $compName) {
            continue;
        }

        if ($locationFilter && $emp['location'] !== $locationFilter) {
            continue;
        }

        if (empty($emp['doj']) || $emp['doj'] === '1900-01-01') {
            continue;
        }

        if ($shiftName) {
            $teamId = $emp['team'];
            if ($teamId === $staffTeamId) {
                $staffEmpIds[$emp['id']] = true;
            } elseif ($teamId === $workerTeamId) {
                $workerEmpIds[$emp['id']] = true;
            } elseif ($teamId === $contractTeamId) {
                $contractEmpIds[$emp['id']] = true;
            } elseif ($teamId === $consultantTeamId) {
                $consultantEmpIds[$emp['id']] = true;
            }
        }

        $deptId  = $emp['deptId'];
        $locId   = $emp['locationId'];
        $desigId = $emp['designationId'];

        // Department headcount
        if (!isset($deptLocAvailableMap[$deptId][$locId])) {
            $deptLocAvailableMap[$deptId][$locId] = 0;
        }
        $deptLocAvailableMap[$deptId][$locId]++;

        // Designation headcount
        if (!isset($desigLocAvailableMap[$deptId][$desigId][$locId])) {
            $desigLocAvailableMap[$deptId][$desigId][$locId] = 0;
        }
        $desigLocAvailableMap[$deptId][$desigId][$locId]++;

        // Build valid employee set here
        $NewFilteredEmployees[] = $emp;
        $filteredEmployees[] = $emp;
    }

    $validEmpIdSet = [];
    foreach ($NewFilteredEmployees as $emp) {
        $validEmpIdSet[$emp['id']] = true;
    }

    // Keep only attendance logs belonging to filtered attendance employees
    $logs = array_values(array_filter($logs, function ($log) use ($validEmpIdSet) {
        return isset($validEmpIdSet[$log['empId']]);
    }));

    $desigLocHcMap = [];
    $designationNameMap = [];
    $designationSortOrderMap = [];

    $sqlDesigLocHc = "SELECT DDL.DepartmentId, DDL.DesignationId, DDL.LocationId, DDL.StandardHeadCount, DG.DesignationsName, DG.SortOrder AS DesignationSortOrder FROM DepartmentDesignationLocationHeadCount DDL WITH (NOLOCK) INNER JOIN Designations DG ON DDL.DesignationId = DG.DesignationId WHERE DDL.UserId = ? AND DDL.LocationId IN ($employeeLocationList) AND DDL.DepartmentId IN ($departmentList)";

    $stmtDesigLocHc = sqlsrv_query($conn, $sqlDesigLocHc, [$targetUserId]);

    $empHasDesigLoc = [];
    foreach ($NewFilteredEmployees as $emp) {
        $k = $emp['deptId'] . '_' . $emp['designationId'] . '_' . $emp['locationId'];
        $empHasDesigLoc[$k] = true;
    }

    if ($stmtDesigLocHc) {
        while ($row = sqlsrv_fetch_array($stmtDesigLocHc, SQLSRV_FETCH_ASSOC)) {
            if ($row['StandardHeadCount'] !== null) {
                $deptId = (int)$row['DepartmentId'];
                $desigId = (int)$row['DesignationId'];
                $locId = (int)$row['LocationId'];
                $stdHc = (int)$row['StandardHeadCount'];

                $key = $deptId . '_' . $desigId . '_' . $locId;

                if ($stdHc > 0 || isset($empHasDesigLoc[$key])) {
                    $desigLocHcMap[$deptId][$desigId][$locId] = $stdHc;
                    $designationNameMap[$desigId] = $row['DesignationsName'];
                    $designationSortOrderMap[$desigId] = (int)($row['DesignationSortOrder'] ?? 0);
                }
            }
        }
    }

    foreach ($NewFilteredEmployees as $emp) {
        $dId = (int)$emp['deptId'];
        $gId = (int)$emp['designationId'];
        $lId = (int)$emp['locationId'];

        if (!isset($desigLocHcMap[$dId][$gId][$lId])) {
            $desigLocHcMap[$dId][$gId][$lId] = 0;
            if (!isset($designationNameMap[$gId])) {
                $designationNameMap[$gId] = $emp['designation'] ?? ('Designation ' . $gId);
            }
            if (!isset($designationSortOrderMap[$gId])) {
                $designationSortOrderMap[$gId] = (int)($emp['designationSortOrder'] ?? 0);
            }
        }
    }

    $deptLocHeadcountMap = [];
    foreach ($deptLocHcMap as $deptId => $locMap) {
        foreach ($locMap as $locId => $req) {
            $avail = $deptLocAvailableMap[$deptId][$locId] ?? 0;

            if ((int)$req > 0 || $avail > 0) {
                $deptLocHeadcountMap[$deptId][$locId] = [
                    'deptName'     => $deptNameMap[$deptId] ?? ('Dept ' . $deptId),
                    'locationName' => $locationNameMap[$locId] ?? ('Location ' . $locId),
                    'required'     => $req,
                    'available'    => $avail
                ];
            }
        }
    }

    $employees = $NewFilteredEmployees;
    $totalEmployees = count($employees);

    // Designation-level headcount, per dept + location
    $desigLocHeadcountMap = []; 
    foreach ($desigLocHcMap as $deptId => $desigMap) {
        foreach ($desigMap as $desigId => $locMap) {
            foreach ($locMap as $locId => $req) {
                $avail = $desigLocAvailableMap[$deptId][$desigId][$locId] ?? 0;

                // Only include designations with a real requirement OR real employees
                if ((int)$req > 0 || $avail > 0) {
                    $desigLocHeadcountMap[$deptId][$desigId][$locId] = [
                        'deptName'        => $deptNameMap[$deptId] ?? ('Dept ' . $deptId),
                        'designationName' => $designationNameMap[$desigId] ?? ('Designation ' . $desigId),
                        'sortOrder'       => $designationSortOrderMap[$desigId] ?? 0,
                        'locationName'    => $locationNameMap[$locId] ?? ('Location ' . $locId),
                        'required'        => $req,
                        'available'       => $avail
                    ];
                }
            }
        }
    }

    $totalRequiredHeadcount = 0;
    $requiredHeadcountByDept = [];      
    $requiredHeadcountByLocation = [];  

    foreach ($selectedLocationIds as $locId) {
        $requiredHeadcountByLocation[$locId] = [
            'machines' => $locationMachineMap[$locId] ?? 0,
            'locationId' => $locId,
            'locationName' => $locationNameMap[$locId] ?? ('Location ' . $locId),
            'required' => null,      // Set to null initially
            'available' => 0,
            'departments' => [],
            'designations' => [],
            'gap' => null            // Set to null initially
        ];
    }

    // 2. Now loop through the department headcounts and ADD them to the pre-filled locations
    foreach ($deptLocHeadcountMap as $deptId => $locMap) {
        $deptName = null;
        $deptReq = 0;
        $deptAvail = 0;

        foreach ($locMap as $locId => $info) {
            $deptName = $info['deptName'];
            $deptReq += $info['required'];
            $deptAvail += $info['available'];
            $totalRequiredHeadcount += $info['required'];

            // If required is null, keep it null, otherwise add the number
            if ($requiredHeadcountByLocation[$locId]['required'] === null) {
                $requiredHeadcountByLocation[$locId]['required'] = ($info['required'] > 0) ? $info['required'] : null;
            } else {
                $requiredHeadcountByLocation[$locId]['required'] += $info['required'];
            }

            $requiredHeadcountByLocation[$locId]['available'] += $info['available'];
            
            $requiredHeadcountByLocation[$locId]['departments'][$info['deptName']] = [
                'required' => $info['required'],
                'available' => $info['available'],
                'gap' => $info['required'] - $info['available'],
                'sortOrder' => $deptSortOrderMap[$deptId] ?? 0
            ];
        }

        $requiredHeadcountByDept[$deptName] = [
            'required' => $deptReq,
            'available' => $deptAvail,
            'gap' => $deptReq - $deptAvail,
            'sortOrder' => $deptSortOrderMap[$deptId] ?? 0
        ];
    }

    foreach ($desigLocHeadcountMap as $deptId => $desigMap) {
        foreach ($desigMap as $desigId => $locMap) {
            foreach ($locMap as $locId => $info) {
                if (!isset($requiredHeadcountByLocation[$locId]['designations'])) {
                    $requiredHeadcountByLocation[$locId]['designations'] = [];
                }

                $requiredHeadcountByLocation[$locId]['designations'][] = [
                    'deptName' => $info['deptName'],
                    'designationName' => $info['designationName'],
                    'sortOrder' => $designationSortOrderMap[$desigId] ?? 0,
                    'required' => $info['required'],
                    'available' => $info['available'],
                    'gap' => $info['required'] - $info['available']
                ];
            }
        }
    }

    foreach ($requiredHeadcountByLocation as &$locData) {
        // If required is null, keep gap as null
        $locData['gap'] = ($locData['required'] !== null) ? ($locData['required'] - $locData['available']) : null;
        $locData['designations'] = $locData['designations'] ?? [];
    }
    unset($locData);

    $requiredHeadcountByLocation = array_values($requiredHeadcountByLocation);

    $totalMachines = 0;
    foreach ($requiredHeadcountByLocation as $locData) {
        $totalMachines += $locData['machines'] ?? 0;
    }

    $requiredHeadcountByLocation = array_values($requiredHeadcountByLocation);

    $dashboardEmployeeCount = count($dashboardEmployees);
    $totalGapHeadcount = $totalRequiredHeadcount - $dashboardEmployeeCount;
    $totalGapHeadcount = $totalRequiredHeadcount - $dashboardEmployeeCount;

    $counts = ['in' => 0, 'out' => 0];
    foreach ($deviceEmployeeStats as $key => $stat) {
        list($empId, $date) = explode('_', $key, 2);
        if ($date >= $dayFrom && $date <= $dayTo) {
            if (isset($validEmpIdSet[$empId])) {
                $counts['in'] += $stat['inCount'] ?? 0;
                $counts['out'] += $stat['outCount'] ?? 0;
            }
        }
    }

    // $presentEmployees = $presentRecordCount + $devicePresentDayCount;
    $presentEmployees = $presentRecordCount;
    // $dataSource = 'attendance+device';
    $dataSource = "attendance";

    $singlePunch = 0;
    $singlePunchKeys = [];
    $singlePunchData = [];
    
    $lateIn = 0;
    $earlyOut = 0;
    $totalHours = 0;
    $hoursCount = 0;
    $manualPunchCount = 0;

    $today = date('Y-m-d');

    $empShiftGroupMap = [];
    foreach ($NewFilteredEmployees as $e) {
        $empShiftGroupMap[$e['id']] = $e['shiftGroupId'];
    }

    foreach ($logs as $log) {
        if (($log['lateBy'] ?? 0) > 0) {
            $lateIn++;
        }
        if (($log['earlyBy'] ?? 0) > 0) {
            $earlyOut++;
        }

        $totalHours += floatval($log['hoursWorked']);

        if ($log['hoursWorked'] > 0) {
            $hoursCount++;
        }
         if (!empty($log['isManualPunch'])) {  
            $manualPunchCount++;              
        }

        $key = $log['empId'] . '_' . $log['date'];
        if (!isset($validEmpIdSet[$log['empId']])) {
            continue;
        }

        $present = (float)$log['present'];
        $absent  = (float)$log['absent'];
        // Skip Weekly Off records
        if ($present == 0 && $absent == 0 && (int)$log['weeklyOff'] === 1) {
            continue;
        }

        if (isset($singlePunchData[$key])) {
            continue;
        }

        $hasInTime = !empty($log['inTime']) && $log['inTime'] !== '00:00' && $log['inTime'] !== '00:00:00';
        $hasOutTime = !empty($log['outTime']) && $log['outTime'] !== '00:00' && $log['outTime'] !== '00:00:00';

        if ($hasInTime && $hasOutTime) {
            continue;
        }

        $punchRecords = trim($log['reportPunchRecords'] ?? '');
        if ($punchRecords === '') {
            continue;
        }

        $punchRecordsLower = strtolower($punchRecords);

        $inCount = substr_count($punchRecordsLower, '(in)');
        $outCount = substr_count($punchRecordsLower, '(out)');
        $totalPunches = $inCount + $outCount;

        if ($totalPunches !== 1) {
            continue;
        }

        if ($inCount === 1) {
            preg_match('/(\d{2}:\d{2}:\d{2})\(in\)/i', $punchRecords, $matches);
            $punchTime = $matches[1] ?? null;

            if (!$punchTime) {
                continue;
            }

            $singlePunch++;
            $singlePunchKeys[] = $key;

            $singlePunchData[$key] = [
                'time' => $punchTime,
                'direction' => 'in',
                'shiftStart' => $log['shiftStart'] ?? null,
                'shiftEnd' => $log['shiftEnd'] ?? null,
                'shiftId' => $log['shiftId'] ?? null,
                'shiftName' => $log['shiftName'] ?? null,
                'shiftGroupId' => $empShiftGroupMap[$log['empId']] ?? null,
                'shiftGroupName' => $shiftGroupNameMap[$empShiftGroupMap[$log['empId']] ?? 0] ?? null,
            ];

            continue;
        }

        preg_match('/(\d{2}:\d{2}:\d{2})\(out\)/i', $punchRecords, $matches);
        $punchTime = $matches[1] ?? null;

        if (!$punchTime) {
            continue;
        }

        $singlePunch++;
        $singlePunchKeys[] = $key;

        $singlePunchData[$key] = [
            'time' => $punchTime,
            'direction' => 'out',
            'shiftStart' => $log['shiftStart'] ?? null,
            'shiftEnd' => $log['shiftEnd'] ?? null,
            'shiftGroupId' => $empShiftGroupMap[$log['empId']] ?? null,
            'shiftGroupName' => $shiftGroupNameMap[$empShiftGroupMap[$log['empId']] ?? 0] ?? null,
        ];
    }

    $remainingAbsentLogs = [];
    foreach ($logs as $log) {
        $key = $log['empId'] . '_' . $log['date'];
        if (isset($singlePunchData[$key])) {
            continue;
        }
        if (!isset($validEmpIdSet[$log['empId']])) {
            continue;
        }
        $code = normalizeStatusCode($log['detailedStatusCode'] ?? '');
        if (!in_array($code, ['A', 'ALD', 'WOA'], true)) {
            continue;
        }
        $remainingAbsentLogs[] = $log;
    }

    // single punch fallback start
    foreach ($remainingAbsentLogs as $log) {
        $key = $log['empId'] . '_' . $log['date'];

        $shiftGroupId = $empShiftGroupMap[$log['empId']] ?? null;
        $shiftIds = $shiftGroupId !== null
            ? ($shiftGroupShiftIdsMap[$shiftGroupId] ?? [])
            : [];

        if (empty($shiftIds)) {
            continue;
        }

        $currentKey = $log['empId'] . '_' . $log['date'];

        $nextDate = date('Y-m-d', strtotime($log['date'] . ' +1 day'));
        $nextKey = $log['empId'] . '_' . $nextDate;

        $employeePunches = [];

        // Current date punches
        if (isset($deviceEmployeeStats[$currentKey]['punches'])) {
            $employeePunches = array_merge(
                $employeePunches,
                $deviceEmployeeStats[$currentKey]['punches']
            );
        }

        // Next date punches
        if (isset($deviceEmployeeStats[$nextKey]['punches'])) {
            $employeePunches = array_merge(
                $employeePunches,
                $deviceEmployeeStats[$nextKey]['punches']
            );
        }

        if (empty($employeePunches)) {
            continue;
        }

        usort($employeePunches, function ($a, $b) {
            return $a['dateTime'] <=> $b['dateTime'];
        });

        $match = findNearShiftPunch($employeePunches, $log['empId'], $log['date'], $shiftIds, $shiftDetailsMap);

        if (!$match) {
            continue;
        }

        $singlePunch++;
        $singlePunchKeys[] = $key;

        $singlePunchData[$key] = [
            'time'            => $match['time'],
            'direction'       => $match['direction'],
            'shiftStart'      => $log['shiftStart'] ?? null,
            'shiftEnd'        => $log['shiftEnd'] ?? null,
            'shiftId'         => $match['matchedShiftId'],
            'shiftGroupId'    => $shiftGroupId,
            'shiftGroupName'  => $shiftGroupNameMap[$shiftGroupId] ?? null,
            'matchedShiftId'  => $match['matchedShiftId'],
            'shiftName'       => $match['shiftName'] ?? null,
            'source'          => 'deviceLogFallback',
        ];
    }
    // single punch fallback end

    $avgHours = $hoursCount > 0 ? round($totalHours / $hoursCount, 2) : 0;

    $statusKeyMap = [];

    foreach ($logs as $log) {

        $key = $log['empId'] . '_' . $log['date'];

        if (isset($singlePunchData[$key])) {
            $statusKeyMap[$key] = 'singlePunch';
            continue;
        }

        $code = normalizeStatusCode($log['detailedStatusCode'] ?? '');
        $isWeeklyOff = intval($log['weeklyOff']) === 1;

        switch ($code) {
            case 'D.P':
                $statusKeyMap[$key] = 'present';
                break;

            case 'P':
                $statusKeyMap[$key] = 'present';
                break;

            case '½PLD':
            case 'L_CL':
            case '½PCL':
            case '½PLD(HO)':
                $statusKeyMap[$key] = 'halfPresent';
                break;

            case 'WO':
                $statusKeyMap[$key] = 'weeklyOff';
                break;

            case 'WOP':
                $statusKeyMap[$key] = $isWeeklyOff? 'weeklyOffPresent': 'present';
                break;

            case '½PLD(WO)':
                $statusKeyMap[$key] = $isWeeklyOff ? 'weeklyOffHalfPresent' : 'halfPresent';
                break;

            case 'A':
            case 'ALD':
            case 'WOA':
            default:
                $statusKeyMap[$key] = 'absent';
                break;
        }
    }

    foreach ($logs as &$log) {
        $key = $log['empId'] . '_' . $log['date'];
        $log['displayStatus'] = $statusKeyMap[$key] ?? 'absent';
    }
    unset($log);

    $rangeStart = new DateTime($dayFrom);
    $rangeEnd = new DateTime($dayTo);

    $deptStats = [];
    $genderStats = [];
    $ageGroupStats = [];
    $companyStats = [];
    $designationStats = [];
    $companyCategoryStats = [];
    
    $staffPresent = 0; 
    $staffHalfPresent = 0; 
    $staffAbsent = 0; 
    $staffWeeklyOff = 0;
    $staffWeeklyOffPresent = 0;
    $staffWeeklyOffHalfPresent = 0;
    $workerPresent = 0; 
    $workerHalfPresent = 0; 
    $workerAbsent = 0; 
    $workerWeeklyOff = 0;
    $workerWeeklyOffPresent = 0;
    $workerWeeklyOffHalfPresent = 0;
    $contractPresent = 0;
    $contractHalfPresent = 0;
    $contractAbsent = 0;
    $contractWeeklyOff = 0;
    $contractWeeklyOffPresent = 0;
    $contractWeeklyOffHalfPresent = 0;
    $consultantPresent = 0;
    $consultantHalfPresent = 0;
    $consultantAbsent = 0;
    $consultantWeeklyOff = 0;
    $consultantWeeklyOffPresent = 0;
    $consultantWeeklyOffHalfPresent = 0;

    $totalEmployeeDays = 0;
    $presentEmployeeDays = 0;
    $weeklyOffPresentDays = 0;
    $halfPresentEmployeeDays = 0;
    $weeklyOffHalfPresentDays = 0;
    $weeklyOffEmployeeDays = 0;
    $absentEmployeeDays = 0;
    $employeeDayStatus = [];

    for ($d = clone $rangeStart; $d <= $rangeEnd; $d->modify('+1 day')) {
        $dateStr = $d->format('Y-m-d');
        foreach ($NewFilteredEmployees as $e) {
            // not joined yet on this date -> do not count
            if (empty($e['doj']) || $e['doj'] > $dateStr) {
                continue;
            }

            // already left before this date -> do not count
            if (!empty($e['dor']) && $e['dor'] < $dateStr) {
                continue;
            }

            $totalEmployeeDays++;    
            $k = $e['id'] . '_' . $dateStr;
            $empStatus = $statusKeyMap[$k] ?? 'absent';
            $employeeDayStatus[$k] = $empStatus;

            incrementAttendanceBucket($deptStats, $e['dept'], $empStatus);
            incrementAttendanceBucket($genderStats, $e['gender'], $empStatus);
            incrementAttendanceBucket($ageGroupStats, resolveAgeGroup($e['dobRaw']), $empStatus);
            incrementAttendanceBucket($companyStats, $e['company'], $empStatus);
            incrementAttendanceBucket($designationStats, $e['designation'], $empStatus);
            incrementAttendanceBucket($companyCategoryStats, $e['companyCategory'], $empStatus);

            if ($empStatus === 'present') {
                $presentEmployeeDays++;
            } elseif ($empStatus === 'weeklyOffPresent') {
                $weeklyOffPresentDays++;
            } elseif ($empStatus === 'halfPresent') {
                $halfPresentEmployeeDays++;
            } elseif ($empStatus === 'weeklyOffHalfPresent') {
                $weeklyOffHalfPresentDays++;
            } elseif ($empStatus === 'weeklyOff') {
                $weeklyOffEmployeeDays++;
            } elseif ($empStatus === 'singlePunch') {
                // Do nothing.
                // Single Punch should not be counted as Absent.
            } else {
                $absentEmployeeDays++;
            }

            if (isset($staffEmpIds[$e['id']])) {
                if ($empStatus === 'present') {
                    $staffPresent++;
                } elseif ($empStatus === 'weeklyOffPresent') {
                    $staffWeeklyOffPresent++;
                } elseif ($empStatus === 'halfPresent') {
                    $staffHalfPresent++;
                } elseif ($empStatus === 'weeklyOffHalfPresent') {
                    $staffWeeklyOffHalfPresent++;
                } elseif ($empStatus === 'weeklyOff') {
                    $staffWeeklyOff++;
                } elseif ($empStatus === 'singlePunch') {
                    // Don't count as absent
                } else {
                    $staffAbsent++;
                }
            } if (isset($workerEmpIds[$e['id']])) {
                if ($empStatus === 'present') {
                    $workerPresent++;
                } elseif ($empStatus === 'weeklyOffPresent') {
                    $workerWeeklyOffPresent++;
                } elseif ($empStatus === 'halfPresent') {
                    $workerHalfPresent++;
                } elseif ($empStatus === 'weeklyOffHalfPresent') {
                    $workerWeeklyOffHalfPresent++;
                } elseif ($empStatus === 'weeklyOff') {
                    $workerWeeklyOff++;
                } elseif ($empStatus === 'singlePunch') {
                    // Don't count as absent
                } else {
                    $workerAbsent++;
                }
            } if (isset($contractEmpIds[$e['id']])) {
                if ($empStatus === 'present') {
                    $contractPresent++;
                } elseif ($empStatus === 'weeklyOffPresent') {
                    $contractWeeklyOffPresent++;
                } elseif ($empStatus === 'halfPresent') {
                    $contractHalfPresent++;
                } elseif ($empStatus === 'weeklyOffHalfPresent') {
                    $contractWeeklyOffHalfPresent++;
                } elseif ($empStatus === 'weeklyOff') {
                    $contractWeeklyOff++;
                } elseif ($empStatus === 'singlePunch') {
                    // Don't count as absent
                } else {
                    $contractAbsent++;
                }
            } if (isset($consultantEmpIds[$e['id']])) {
                if ($empStatus === 'present') {
                    $consultantPresent++;
                } elseif ($empStatus === 'weeklyOffPresent') {
                    $consultantWeeklyOffPresent++;
                } elseif ($empStatus === 'halfPresent') {
                    $consultantHalfPresent++;
                } elseif ($empStatus === 'weeklyOffHalfPresent') {
                    $consultantWeeklyOffHalfPresent++;
                } elseif ($empStatus === 'weeklyOff') {
                    $consultantWeeklyOff++;
                } elseif ($empStatus === 'singlePunch') {
                    // Don't count as absent
                } else {
                    $consultantAbsent++;
                }
            }
        }
    }

    $presentEmployees = $presentEmployeeDays;
    $absentEmployees = $absentEmployeeDays;
    $halfPresentTotal = $halfPresentEmployeeDays;
    $weeklyOffTotal = $weeklyOffEmployeeDays;

    $shiftStats = computeShiftStats($NewFilteredEmployees, $logs, $deviceEmployeeStats, $employeesInAttendanceLogs, $dayFrom, $dayTo, $conn, $singlePunchData);

    if ($returnData) {
        return [
            'conn' => $conn,
            'employees' => $NewFilteredEmployees,
            'logs' => $logs,
            'devTables' => $devTables,
            'dayFrom' => $dayFrom,
            'dayTo' => $dayTo,
            'shiftStats' => $shiftStats,
            'resignedEmployees' => $resignedEmployees,
            'newJoinedEmployees' => $newJoinedEmployees
        ];
    }

    $totalTime = round((microtime(true) - $apiStart) * 1000, 2);

    $punchDaysByEmp = [];
    $punchDetailsByEmp = [];
    foreach ($employeeDayStatus as $key => $status) {
        list($empId, $date) = explode('_', $key, 2);

        if (!isset($validEmpIdSet[$empId])) {
            continue;
        }

        if ($date < $dayFrom || $date > $dayTo) {
            continue;
        }

        if ($status !== 'absent' && $status !== 'weeklyOff') {
            $punchDaysByEmp[$empId] = ($punchDaysByEmp[$empId] ?? 0) + 1;

            $punchDetailsByEmp[$empId][] = [
                'date' => $date,
                'status' => $status
            ];
        }
    }

    $zeroPunches = 0;
    $punches1to5 = 0;
    $punches6to10 = 0;
    $zeroPunchEmpIds = [];
    $punches1to5EmpIds = [];
    $punches6to10EmpIds = [];
    $zeroPunchDetails = [];
    $punches1to5Details = [];
    $punches6to10Details = [];
    foreach ($NewFilteredEmployees as $emp) {
        if (empty($emp['doj']) || $emp['doj'] === '1900-01-01') {
            continue;
        }

        $empId = $emp['id'];
        $effectiveStart = max($dayFrom, $emp['doj']);
        $days = 0;
        
        foreach ($punchDetailsByEmp[$empId] ?? [] as $punch) {
            if ($punch['date'] >= $effectiveStart && $punch['date'] <= $dayTo) {
                $days++;
            }
        }

        if ($days === 0) {
            $zeroPunches++;
            $zeroPunchEmpIds[] = $empId;
            $zeroPunchDetails[] = [
                'empId' => $empId,
                'employeeName' => $emp['name'],
                'employeeCode' => $emp['code'],
                'punchDays' => 0,
                'dates' => []
            ];
        } elseif ($days >= 1 && $days <= 5) {
            $punches1to5++;
            $punches1to5EmpIds[] = $empId;
            $punches1to5Details[] = [
                'empId' => $empId,
                'employeeName' => $emp['name'],
                'employeeCode' => $emp['code'],
                'punchDays' => $days,
                'dates' => $punchDetailsByEmp[$empId] ?? []
            ];
        } elseif ($days >= 6 && $days <= 10) {
            $punches6to10++;
            $punches6to10EmpIds[] = $empId;
            $punches6to10Details[] = [
                'empId' => $empId,
                'employeeName' => $emp['name'],
                'employeeCode' => $emp['code'],
                'punchDays' => $days,
                'dates' => $punchDetailsByEmp[$empId] ?? []
            ];
        }
    }

    $performanceLog = [
        'time' => date('Y-m-d H:i:s'),
        'dateFrom' => $dayFrom,
        'dateTo' => $dayTo,
        'employeeRowsFetched' => $employeeRowsFetched,
        'attendanceRowsFetched' => $attendanceRowsFetched,
        'employeeQueryMs' => $queryTime,
        'employeeLoopMs' => $employeeLoopTime,
        'employeeMs' => $employeeTime,
        'resignedQueryMs' => $resignedQueryTime,
        'newJoinedQueryMs' => $newJoinedQueryTime,
        'resignedJoinedMs' => $resignedJoinedTime,
        'attendanceQueryMs' => round($attendanceQueryTime, 2),
        'attendanceLoopMs' => round($attendanceLoopTime, 2),
        'attendanceMs' => $attendanceTime,
        'deviceMs' => $deviceTime,
        'totalMs' => $totalTime
    ];

    file_put_contents(
        __DIR__ . '/dashboard_debug.log',
        json_encode($performanceLog, JSON_PRETTY_PRINT) . PHP_EOL,
        FILE_APPEND | LOCK_EX
    );

    echo json_encode([
        'success' => true,

        'todayStats' => [
            'present' => $presentEmployees,
            'weeklyOffPresent' => $weeklyOffPresentDays,
            'halfPresent' => $halfPresentTotal,
            'weeklyOffHalfPresent' => $weeklyOffHalfPresentDays,
            'weeklyOff' => $weeklyOffTotal,
            'absent' => $absentEmployees,
            'total' => $totalEmployees,
            'singlePunch' => $singlePunch,
            'manualPunch' => $manualPunchCount,
            'lateIn' => $lateIn,
            'earlyOut' => $earlyOut,
            'avgHours' => $avgHours,
            'resigned' => count($resignedEmployees),
            'newJoined' => count($newJoinedEmployees)
        ],
        'requiredHeadcount' => ($totalRequiredHeadcount > 0) ? $totalRequiredHeadcount : null,
        'totalMachines' => $totalMachines,
        'gapHeadcount' => $totalGapHeadcount,
        'requiredHeadcountByDept' => $requiredHeadcountByDept,
        'requiredHeadcountByLocation' => $requiredHeadcountByLocation,
        'teamConfig' => [
            'staffTeamId' => $staffTeamId,
            'workerTeamId' => $workerTeamId,
            'contractTeamId' => $contractTeamId,
            'consultantTeamId' => $consultantTeamId,
        ],
        'placeholderIds' => $placeholderIds,
        'singlePunchKeys' => $singlePunchKeys,
        'singlePunchData' => $singlePunchData,
        'employeeDayStatus' => $employeeDayStatus,
        'staffWorkerStats' => [
            'staffTotal' => count($staffEmpIds),
            'staffPresent' => $staffPresent,
            'staffWeeklyOffPresent' => $staffWeeklyOffPresent,
            'staffHalfPresent' => $staffHalfPresent,
            'staffWeeklyOffHalfPresent' => $staffWeeklyOffHalfPresent,
            'staffWeeklyOff' => $staffWeeklyOff,
            'staffAbsent' => $staffAbsent,
            'workerTotal' => count($workerEmpIds),
            'workerPresent' => $workerPresent,
            'workerWeeklyOffPresent' => $workerWeeklyOffPresent,
            'workerHalfPresent' => $workerHalfPresent,
            'workerWeeklyOffHalfPresent' => $workerWeeklyOffHalfPresent,
            'workerWeeklyOff' => $workerWeeklyOff,
            'workerAbsent' => $workerAbsent,
            'contractTotal' => count($contractEmpIds),
            'contractPresent' => $contractPresent,
            'contractWeeklyOffPresent' => $contractWeeklyOffPresent,
            'contractHalfPresent' => $contractHalfPresent,
            'contractWeeklyOffHalfPresent' => $contractWeeklyOffHalfPresent,
            'contractWeeklyOff' => $contractWeeklyOff,
            'contractAbsent' => $contractAbsent,
            'consultantTotal' => count($consultantEmpIds),
            'consultantPresent' => $consultantPresent,
            'consultantWeeklyOffPresent' => $consultantWeeklyOffPresent,
            'consultantHalfPresent' => $consultantHalfPresent,
            'consultantWeeklyOffHalfPresent' => $consultantWeeklyOffHalfPresent,
            'consultantWeeklyOff' => $consultantWeeklyOff,
            'consultantAbsent' => $consultantAbsent,
        ],
        
        'punchFrequency' => [
            'zeroPunches'  => $zeroPunches,
            'punches1to5'  => $punches1to5,
            'punches6to10' => $punches6to10,
        ],

        'punchFrequencyDetails' => [
            'zero' => $zeroPunchDetails,
            'oneToFive' => $punches1to5Details,
            'sixToTen' => $punches6to10Details,
        ],

        'punchFrequencyEmpIds' => [
            'zero' => $zeroPunchEmpIds,
            'oneToFive' => $punches1to5EmpIds,
            'sixToTen' => $punches6to10EmpIds,
        ],

        'deptWiseStats' => $deptStats,
        'genderWiseStats' => $genderStats,
        'ageGroupWiseStats' => $ageGroupStats,
        'companyWiseStats' => $companyStats,
        'designationWiseStats' => $designationStats,
        'companyCategoryStats' => $companyCategoryStats,

        'employees' => $NewFilteredEmployees,
        'dashboardEmployees' => $dashboardEmployees,
        'attendanceLogs' => $logs,
        'counts' => $counts,
        'shiftStats' => $shiftStats,
        'resignedEmployees' => $resignedEmployees,
        'newJoinedEmployees' => $newJoinedEmployees,
        'locationScope' => $locationScope,
        'timestamp' => date('Y-m-d H:i:s'),
        'dataSource' => $dataSource
    ]);
}

/**
 * Fetch all rows from a SQLSRV statement.
 */
function fetchSqlsrvRows($stmt) {
    $rows = [];

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $rows[] = $row;
    }

    sqlsrv_free_stmt($stmt);

    return $rows;
}

function isShiftTimeMatch($punchTime, $shiftTime, $minutesBefore, $minutesAfter) {
    if (empty($punchTime) || empty($shiftTime)) {
        return false;
    }

    if ($punchTime instanceof DateTime) {
        $punchMinutes = ((int)$punchTime->format('H') * 60) + (int)$punchTime->format('i');
    } else {
        $punchTimestamp = strtotime((string)$punchTime);

        if ($punchTimestamp === false) {
            return false;
        }

        $punchMinutes = ((int)date('H', $punchTimestamp) * 60) + (int)date('i', $punchTimestamp);
    }

    if ($shiftTime instanceof DateTime) {
        $shiftMinutes = ((int)$shiftTime->format('H') * 60) + (int)$shiftTime->format('i');
    } else {
        $shiftTimestamp = strtotime((string)$shiftTime);

        if ($shiftTimestamp === false) {
            return false;
        }

        $shiftMinutes = ((int)date('H', $shiftTimestamp) * 60) + (int)date('i', $shiftTimestamp);
    }

    $difference = $punchMinutes - $shiftMinutes;

    if ($difference > 720) {
        $difference -= 1440;
    } elseif ($difference < -720) {
        $difference += 1440;
    }

    return $difference >= -$minutesBefore && $difference <= $minutesAfter;
}

function overtimeDebugLog($message) {
    // Speed: collect lines in memory and write them to the log in one go at the end of the request,
    // instead of opening the file once per employee. Log content is unchanged.
    static $buffer = null;
    if ($buffer === null) {
        $buffer = [];
        register_shutdown_function(function () use (&$buffer) {
            if (!empty($buffer)) {
                file_put_contents(__DIR__ . '/dashboard_debug.log', implode('', $buffer), FILE_APPEND);
            }
        });
    }
    $buffer[] = '[' . date('Y-m-d H:i:s') . '] ' . $message . PHP_EOL;
}

function canViewOvertimeData($userId) {
    return in_array((int)$userId, [14, 28, 33, 34, 35, 36], true);
}

function fetchOvertimeAttendanceRows($conn, $dayFrom, $dayTo, $locationList, $companyList, $departmentList, &$queryFailed = false) {
    $queryFailed = false;
    $allTableNames = [];
    $stmtAllTables = sqlsrv_query($conn, "SELECT name FROM sys.tables WHERE name LIKE 'AttendanceLogs_%' OR name LIKE 'NewAttendanceLogs_%'");

    if ($stmtAllTables) {
        while ($row = sqlsrv_fetch_array($stmtAllTables, SQLSRV_FETCH_ASSOC)) {
            $allTableNames[$row['name']] = true;
        }
        sqlsrv_free_stmt($stmtAllTables);
    } else {
        $queryFailed = true;
        overtimeDebugLog("FAILED TO LOAD ATTENDANCE TABLE NAMES: " . print_r(sqlsrv_errors(), true));
        return [];
    }

    $attendanceRows = [];
    $rangeStart = new DateTime($dayFrom);
    $rangeEnd = new DateTime($dayTo);
    $rangeEnd->modify('+1 day');

    $monthCursor = clone $rangeStart;
    $monthCursor->modify('first day of this month');

    while ($monthCursor < $rangeEnd) {
        $month = $monthCursor->format('n');
        $year = $monthCursor->format('Y');
        $attTableName = "AttendanceLogs_" . $month . "_" . $year;
        $newAttTableName = "NewAttendanceLogs_" . $month . "_" . $year;

        if (isset($allTableNames[$attTableName]) && isset($allTableNames[$newAttTableName])) {
            $query = "SELECT al.EmployeeId, e.EmployeeCode, c.ZoneId AS ZoneId, e.EmployeeName AS name, e.DOB, e.DOJ, e.DOR, e.Gender, e.CompanyId, e.DepartmentId, e.Designation AS EmpDesignationId, e.Location AS LocationId, e.ShiftGroupId, al.ShiftId, CAST(al.AttendanceDate AS DATE) AS attendanceDate, al.InTime AS AttendanceLogInTime, al.OutTime AS AttendanceLogOutTime, nal.InTime AS NewAttendanceLogInTime, nal.OutTime AS NewAttendanceLogOutTime FROM [$attTableName] al LEFT JOIN [$newAttTableName] nal ON al.EmployeeId = nal.EmployeeId AND CAST(al.AttendanceDate AS DATE) = CAST(nal.InPunchDate AS DATE) INNER JOIN Employees e WITH (NOLOCK) ON al.EmployeeId = e.EmployeeId LEFT JOIN Companies c WITH (NOLOCK) ON e.CompanyId = c.CompanyId WHERE CAST(al.AttendanceDate AS DATE) >= ? AND CAST(al.AttendanceDate AS DATE) <= ? AND e.Location IN ($locationList) AND e.CompanyId IN ($companyList) AND e.DepartmentId IN ($departmentList) AND (nal.EmployeeId IS NOT NULL OR al.ShiftId IN (50, 51))";
            $params = [$dayFrom, $dayTo];

            overtimeDebugLog("Processing Table: $attTableName | $newAttTableName");
            $stmt = sqlsrv_query($conn, $query, $params);

            if ($stmt === false) {
                $queryFailed = true;
                overtimeDebugLog("SQL QUERY FAILED");
                overtimeDebugLog("SQL Errors: " . print_r(sqlsrv_errors(), true));
                overtimeDebugLog("SQL Query: " . $query);
                overtimeDebugLog("SQL Params: " . print_r($params, true));
            } else {
                $monthRows = fetchSqlsrvRows($stmt);
                overtimeDebugLog("SQL Rows Found for $month/$year: " . count($monthRows));

                foreach ($monthRows as $monthRow) {
                    $attendanceRows[] = $monthRow;
                }
            }
        }

        $monthCursor->modify('+1 month');
    }

    return $attendanceRows;
}

function isConfirmedOvertimeDateMatch($row) {
    return !empty($row['NewAttendanceLogInTime']) && !empty($row['NewAttendanceLogOutTime']);
}

/**
 * Handle Overtime Data Fetch
 * Runs for all users. Logic branches by $loggedInUserId.
 */
function handleOvertimeData($input) {
    $loggedInUserId = intval($_SESSION['userId'] ?? 0);
    $canViewOvertime = canViewOvertimeData($loggedInUserId);

    if ($loggedInUserId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        return;
    }

    if (isset($input['date_from']) && isset($input['date_to'])) {
        $dayFrom = $input['date_from'];
        $dayTo = $input['date_to'];
    } else {
        $month = intval($input['month'] ?? date('n'));
        $year = intval($input['year'] ?? date('Y'));

        $fromDay = intval($input['day_from'] ?? 1);
        $toDay = intval($input['day_to'] ?? date('t', strtotime("$year-$month-01")));

        $dayFrom = "$year-" . sprintf("%02d", $month) . "-" . sprintf("%02d", $fromDay);
        $dayTo = "$year-" . sprintf("%02d", $month) . "-" . sprintf("%02d", $toDay);
    }

    $deptName = (isset($input['dept']) && $input['dept'] !== 'All') ? $input['dept'] : null;

    $compName = (isset($input['company']) && $input['company'] !== 'All') ? $input['company'] : null;

    $designationName = (isset($input['designation']) && $input['designation'] !== 'All') ? $input['designation'] : null;

    $locationName = (isset($input['location']) && $input['location'] !== 'All') ? $input['location'] : null;

    $conn = getSQLServer();

    if ($canViewOvertime) {
        $scope = resolveScope($conn, $input);

        $userLocations = $scope['locations'];
        $userCompanies = $scope['companies'];
        $userDepartments = $scope['departments'];

        $locationList = '0';
        if (!empty($userLocations)) {
            $locationList = implode(',', array_map('intval', $userLocations));
        } else {
            $locationList = '0';
        }

        $companyList = '0';
        if (!empty($userCompanies)) {
            $companyList = implode(',', array_map('intval', $userCompanies));
        } else {
            $companyList = '0';
        }

        $departmentList = '0';
        if (!empty($userDepartments)) {
            $departmentList = implode(',', array_map('intval', $userDepartments));
        } else {
            $departmentList = '0';
        }

        overtimeDebugLog("========== OVERTIME DEBUG START ==========");
        overtimeDebugLog("User ID: " . $loggedInUserId);
        overtimeDebugLog("Scope: " . print_r($scope, true));
        overtimeDebugLog("Location List: " . $locationList);
        overtimeDebugLog("Company List: " . $companyList);
        overtimeDebugLog("Department List: " . $departmentList);
        overtimeDebugLog("Date From: " . $dayFrom);
        overtimeDebugLog("Date To: " . $dayTo);

        $companyMap = [];

        $stmtCompanies = sqlsrv_query($conn, "SELECT CompanyId, CompanyFName FROM Companies WITH (NOLOCK) WHERE CompanyId IN ($companyList)");

        if ($stmtCompanies) {
            while ($row = sqlsrv_fetch_array($stmtCompanies, SQLSRV_FETCH_ASSOC)) {
                $companyMap[$row['CompanyId']] = $row['CompanyFName'];
            }
            sqlsrv_free_stmt($stmtCompanies);
        }

        $departmentMap = [];

        $stmtDepartments = sqlsrv_query($conn, "SELECT DepartmentId, DepartmentFName FROM Departments WITH (NOLOCK) WHERE DepartmentId IN ($departmentList)");

        if ($stmtDepartments) {
            while ($row = sqlsrv_fetch_array($stmtDepartments, SQLSRV_FETCH_ASSOC)) {
                $departmentMap[$row['DepartmentId']] = $row['DepartmentFName'];
            }
            sqlsrv_free_stmt($stmtDepartments);
        }

        $designationMap = [];

        $stmtDesignations = sqlsrv_query($conn, "SELECT DesignationId, DesignationsName FROM Designations WITH (NOLOCK)");

        if ($stmtDesignations) {
            while ($row = sqlsrv_fetch_array($stmtDesignations, SQLSRV_FETCH_ASSOC)) {
                $desigId = (int)$row['DesignationId'];
                $designationMap[$desigId] = trim($row['DesignationsName']);
            }
            sqlsrv_free_stmt($stmtDesignations);
        } else {
            overtimeDebugLog("FAILED TO LOAD DESIGNATIONS: " . print_r(sqlsrv_errors(), true));
        }

        $locationMap = [];

        $stmtLocations = sqlsrv_query($conn, "SELECT LocationId, LocationName FROM Locations WITH (NOLOCK) WHERE LocationId IN ($locationList)");

        if ($stmtLocations) {
            while ($row = sqlsrv_fetch_array($stmtLocations, SQLSRV_FETCH_ASSOC)) {
                $locationMap[$row['LocationId']] = $row['LocationName'];
            }
            sqlsrv_free_stmt($stmtLocations);
        }

        $shiftMap = [];

        $stmtShifts = sqlsrv_query($conn, "SELECT ShiftId, ShiftName, BeginTime, EndTime FROM Shifts WITH (NOLOCK)");

        if ($stmtShifts) {
            while ($row = sqlsrv_fetch_array($stmtShifts, SQLSRV_FETCH_ASSOC)) {
                $shiftMap[$row['ShiftId']] = [
                    'name' => $row['ShiftName'],
                    'beginTime' => $row['BeginTime'],
                    'endTime' => $row['EndTime']
                ];
            }
            sqlsrv_free_stmt($stmtShifts);
        }

        $shiftGroupMap = [];

        $stmtShiftGroups = sqlsrv_query($conn, "SELECT ShiftGroupId, ShiftIds FROM ShiftGroups WITH (NOLOCK)");

        if ($stmtShiftGroups) {
            while ($row = sqlsrv_fetch_array($stmtShiftGroups, SQLSRV_FETCH_ASSOC)) {
                $shiftGroupMap[$row['ShiftGroupId']] = $row['ShiftIds'];
            }
            sqlsrv_free_stmt($stmtShiftGroups);
        }

        $zoneMap = [];

        $stmtZones = sqlsrv_query($conn, "SELECT ZoneId, ZoneName FROM Zones WITH (NOLOCK)");

        if ($stmtZones) {
            while ($row = sqlsrv_fetch_array($stmtZones, SQLSRV_FETCH_ASSOC)) {
                $zoneName = strtoupper(trim($row['ZoneName'] ?? ''));

                switch ($zoneName) {
                    case 'CONTRACTOR': 
                        $category = 'CONTRACTOR'; 
                        break;

                    case 'ONROLL':
                        $category = 'ON-ROLL';
                        break;

                    case 'CC':
                        $category = 'CC';
                        break;

                    case 'OUTSOURCE':
                        $category = 'OUTSOURCE';
                        break;

                    default:
                        $category = 'OTHER';
                        break;
                }

                $zoneMap[(int)$row['ZoneId']] = $category;
            }
            sqlsrv_free_stmt($stmtZones);
        } else {
            overtimeDebugLog("FAILED TO LOAD ZONES: " . print_r(sqlsrv_errors(), true));
        }

        $attendanceRows = fetchOvertimeAttendanceRows(
            $conn,
            $dayFrom,
            $dayTo,
            $locationList,
            $companyList,
            $departmentList
        );

        overtimeDebugLog("Total Attendance Rows Collected: " . count($attendanceRows));

        $shift26Records = [];
        $otRecords = [];
        $mightBeOT = [];

        foreach ($attendanceRows as $row) {
            $company = 'Unknown';
            $department = 'Unknown';
            $designation = '';
            $location = '';

            if (isset($companyMap[$row['CompanyId']])) {
                $company = $companyMap[$row['CompanyId']];
            }

            if (isset($departmentMap[$row['DepartmentId']])) {
                $department = $departmentMap[$row['DepartmentId']];
            }

            $empDesigId = isset($row['EmpDesignationId']) ? (int)$row['EmpDesignationId'] : 0;

            if ($empDesigId > 0 && array_key_exists($empDesigId, $designationMap)) {
                $designation = $designationMap[$empDesigId];
            } else {
                $designation = 'Missing ID: ' . $empDesigId; 
            }

            if (isset($locationMap[$row['LocationId']])) {
                $location = $locationMap[$row['LocationId']];
            }

            $companyCategory = $zoneMap[(int)($row['ZoneId'] ?? 0)] ?? 'OTHER';

            $isValid = true;

            if ($deptName !== null && $department !== $deptName) {
                $isValid = false;
            }

            if ($compName !== null && $company !== $compName) {
                $isValid = false;
            }

            if ($designationName !== null && $designation !== $designationName) {
                $isValid = false;
            }

            if ($locationName !== null && $location !== $locationName) {
                $isValid = false;
            }

            if ($isValid) {
                $attDate = '';

                if ($row['attendanceDate'] instanceof DateTime) {
                    $attDate = $row['attendanceDate']->format('Y-m-d');
                } else {
                    $attDate = (string)$row['attendanceDate'];
                }

                $attendanceLogInTime = '';

                if ($row['AttendanceLogInTime'] instanceof DateTime) {
                    $attendanceLogInTime = $row['AttendanceLogInTime']->format('Y-m-d H:i:s');
                } else {
                    $attendanceLogInTime = (string)$row['AttendanceLogInTime'];
                }

                $attendanceLogOutTime = '';

                if ($row['AttendanceLogOutTime'] instanceof DateTime) {
                    $attendanceLogOutTime = $row['AttendanceLogOutTime']->format('Y-m-d H:i:s');
                } else {
                    $attendanceLogOutTime = (string)$row['AttendanceLogOutTime'];
                }

                $newAttendanceLogInTime = '';

                if ($row['NewAttendanceLogInTime'] instanceof DateTime) {
                    $newAttendanceLogInTime = $row['NewAttendanceLogInTime']->format('Y-m-d H:i:s');
                } else {
                    $newAttendanceLogInTime = (string)$row['NewAttendanceLogInTime'];
                }

                $newAttendanceLogOutTime = '';

                if ($row['NewAttendanceLogOutTime'] instanceof DateTime) {
                    $newAttendanceLogOutTime = $row['NewAttendanceLogOutTime']->format('Y-m-d H:i:s');
                } else {
                    $newAttendanceLogOutTime = (string)$row['NewAttendanceLogOutTime'];
                }

                $shift1 = '';
                $shift1BeginTime = '';
                $shift1EndTime = '';

                $shift1InTime = $attendanceLogInTime;
                $shift1OutTime = $attendanceLogOutTime;

                if (isset($shiftMap[$row['ShiftId']])) {
                    $shift1 = $shiftMap[$row['ShiftId']]['name'];
                    $shift1BeginTime = $shiftMap[$row['ShiftId']]['beginTime'];
                    $shift1EndTime = $shiftMap[$row['ShiftId']]['endTime'];
                }

                $shift2 = 'NoShift';
                $shift2BeginTime = '';
                $shift2EndTime = '';

                $shift2InTime = $newAttendanceLogInTime;
                $shift2OutTime = $newAttendanceLogOutTime;

                $hasNewInTime = !empty($row['NewAttendanceLogInTime']);
                $hasNewOutTime = !empty($row['NewAttendanceLogOutTime']);

                $shiftGroupIds = [];

                if (isset($shiftGroupMap[$row['ShiftGroupId']])) {
                    $shiftGroupIds = explode(',', $shiftGroupMap[$row['ShiftGroupId']]);
                }

                foreach ($shiftGroupIds as $groupShiftId) {
                    $groupShiftId = intval(trim($groupShiftId));

                    if (isset($shiftMap[$groupShiftId])) {
                        $groupShift = $shiftMap[$groupShiftId];

                        $inMatch = false;
                        $outMatch = false;

                        if ($hasNewInTime) {
                            $inMatch = isShiftTimeMatch($row['NewAttendanceLogInTime'], $groupShift['beginTime'], 180, 180);
                        }

                        if ($hasNewOutTime) {
                            $outMatch = isShiftTimeMatch($row['NewAttendanceLogOutTime'], $groupShift['endTime'], 60, 120);
                        }

                        $matched = false;

                        if ($hasNewInTime && $hasNewOutTime) {
                            $matched = ($inMatch && $outMatch);
                        } elseif ($hasNewInTime) {
                            $matched = $inMatch;
                        } elseif ($hasNewOutTime) {
                            $matched = $outMatch;
                        }

                        if ($matched) {
                            $shift2 = $groupShift['name'];
                            $shift2BeginTime = $groupShift['beginTime'];
                            $shift2EndTime = $groupShift['endTime'];
                            break;
                        }
                    }
                }

                $formatTime = function($timeStr) {
                    if (empty($timeStr) || $timeStr === 'NoShift') {
                        return '00:00';
                    }
                
                    if (strpos($timeStr, ' ') !== false) {
                        $parts = explode(' ', $timeStr);
                        $timeStr = end($parts);
                    }
                
                    $timeParts = explode(':', $timeStr);
                    if (count($timeParts) >= 2) {
                        return $timeParts[0] . ':' . $timeParts[1];
                    }
                
                    return '00:00';
                };

                $record = [
                    'employeeCode' => $row['EmployeeCode'],
                    'name' => $row['name'],
                    'company' => $company,
                    'companyCategory' => $companyCategory,
                    'department' => $department,
                    'designation' => $designation,
                    'location' => $location,
                    'dob' => ($row['DOB'] instanceof DateTimeInterface) ? $row['DOB']->format('Y-m-d') : null,
                    'doj' => ($row['DOJ'] instanceof DateTimeInterface) ? $row['DOJ']->format('Y-m-d') : null,
                    'dor' => ($row['DOR'] instanceof DateTimeInterface) ? $row['DOR']->format('Y-m-d') : null,
                    'gender' => in_array(strtoupper(trim((string)($row['Gender'] ?? ''))), ['MALE', 'M'], true) ? 'Male' : (trim((string)($row['Gender'] ?? '')) === '' ? '' : 'Female'),
                    'attendanceDate' => $attDate,

                    // Shift 1
                    'shift1' => $shift1,
                    'shift1BeginTime' => $formatTime($shift1BeginTime),
                    'shift1EndTime' => $formatTime($shift1EndTime),
                    'AttendanceLogsInTime' => $formatTime($shift1InTime),
                    'AttendanceLogsOutTime' => $formatTime($shift1OutTime),

                    // Shift 2
                    'shift2' => $shift2,
                    'shift2BeginTime' => $formatTime($shift2BeginTime),
                    'shift2EndTime' => $formatTime($shift2EndTime),
                    'NewAttendanceLogsInTime' => $formatTime($shift2InTime),
                    'NewAttendanceLogsOutTime' => $formatTime($shift2OutTime),

                    'type' => 'Overtime (Date Match)'
                ];

                if (in_array((int)($row['ShiftId'] ?? 0), [50, 51], true)) {
                    $record['type'] = '26 Hr Shift';
                    $shift26Records[] = $record;
                } elseif (isConfirmedOvertimeDateMatch($row)) {
                    $otRecords[] = $record;
                } else {
                    $mightBeOT[] = $record;
                }
            }

            overtimeDebugLog(
                "Employee: " . $row['EmployeeCode'] .
                " | Company: " . $company .
                " | Department: " . $department .
                " | Designation: " . $designation .
                " | Location: " . $location .
                " | Filter Valid: " . ($isValid ? 'YES' : 'NO')
            );
        }

        $seenEmpCodes = [];

        foreach ($shift26Records as $r) {
            $seenEmpCodes[$r['employeeCode']] = true;
        }

        foreach ($otRecords as $r) {
            $seenEmpCodes[$r['employeeCode']] = true;
        }

        foreach ($mightBeOT as $r) {
            $seenEmpCodes[$r['employeeCode']] = true;
        }

        echo json_encode([
            'success' => true,
            'overtime' => [
                'summary' => [
                    'shift26Count' => count($shift26Records),
                    'otRecordsCount' => count($otRecords),
                    'mightBeOTCount' => count($mightBeOT),
                    'employeeCount' => count($seenEmpCodes),
                ],

                'shift26Records' => $shift26Records,
                'otRecords' => $otRecords,
                'mightBeOT' => $mightBeOT,

                'filtersApplied' => [
                    'date_from' => $dayFrom,
                    'date_to' => $dayTo,
                    'dept' => $deptName,
                    'company' => $compName,
                    'designation' => $designationName,
                    'location' => $locationName,
                ],

                'scope' => 'date_match_pilot',
                'generatedAt' => date('Y-m-d H:i:s'),
            ],
        ]);

        return;
    }

    echo json_encode([
        'success' => false,
        'message' => 'Coming Soon',
        'overtime' => [
            'summary' => [
                'overtimeRecords' => 0,
                'employeeCount' => 0,
            ],
            'records' => [],
        ]
    ]);
}

function getSubAdmins() {
    if (empty($_SESSION['isMaster'])) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $conn = getSQLServer();

    $currentUserId = intval($_SESSION['userId'] ?? 0);

    $sql = "SELECT UserId, LoginName, RoleName FROM SystemUsers WHERE RecordStatus = 1";

    $stmt = sqlsrv_query($conn, $sql);

    if ($stmt === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to load users',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    $subAdmins = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $uid = intval($row['UserId']);

        $locations = [];

        $stmtLoc = sqlsrv_query($conn, "SELECT L.LocationName FROM UserLocations UL INNER JOIN Locations L ON UL.LocationId = L.LocationId WHERE UL.UserId = ?", [$uid]);

        if ($stmtLoc !== false) {
            while ($r = sqlsrv_fetch_array($stmtLoc, SQLSRV_FETCH_ASSOC)) {
                $locations[] = $r['LocationName'];
            }
        }

        $companies = [];

        $stmtComp = sqlsrv_query($conn, "SELECT C.CompanyFName FROM UserCompanies UC INNER JOIN Companies C ON UC.CompanyId = C.CompanyId WHERE UC.UserId = ?", [$uid]);

        if ($stmtComp !== false) {
            while ($r = sqlsrv_fetch_array($stmtComp, SQLSRV_FETCH_ASSOC)) {
                $companies[] = $r['CompanyFName'];
            }
        }

        $departments = [];

        $stmtDept = sqlsrv_query($conn, "SELECT D.DepartmentFName FROM UserDepartments UD INNER JOIN Departments D ON UD.DepartmentId = D.DepartmentId WHERE UD.UserId = ?", [$uid]);

        if ($stmtDept !== false) {
            while ($r = sqlsrv_fetch_array($stmtDept, SQLSRV_FETCH_ASSOC)) {
                $departments[] = $r['DepartmentFName'];
            }
        }

        $isSubMaster = empty($locations) && empty($companies) && empty($departments);

        if ($isSubMaster && $uid !== $currentUserId) {
            continue;
        }

        $subAdmins[] = [
            'id' => $uid,
            'name' => $row['LoginName'],
            'role' => $row['RoleName'],
            'locations' => $locations,
            'companies' => $companies,
            'departments' => $departments
        ];
    }

    echo json_encode([
        'success' => true,
        'data' => $subAdmins
    ]);
}


// Select Department - Designation mapping
function handleGetDepartmentDesignationMapping($input = []) {
    $conn = getSQLServer();

    $loggedInUserId = intval($_SESSION['userId'] ?? 0);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);

        return;
    }

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            echo json_encode([
                'success' => false,
                'message' => 'Target UserId is required'
            ]);
    
            return;
        }

    } else {
        $targetUserId = $loggedInUserId;
    }

    $checkUserSql = "SELECT UserId, LoginName, RoleName, IsAdmin, RecordStatus FROM SystemUsers WHERE UserId = ? AND RecordStatus = 1";

    $checkUserStmt = sqlsrv_query($conn, $checkUserSql, [$targetUserId]);

    $targetUser = $checkUserStmt ? sqlsrv_fetch_array($checkUserStmt, SQLSRV_FETCH_ASSOC) : null;

    if (!$targetUser) {
        echo json_encode([
            'success' => false,
            'message' => 'Invalid user selected'
        ]);
        return;
    }

    $departments = [];

    $stmtDept = sqlsrv_query($conn, "SELECT DepartmentId, DepartmentFName FROM Departments WITH (NOLOCK) WHERE RecordStatus = 1 ORDER BY CASE WHEN SortOrder IS NULL THEN 1 ELSE 0 END, SortOrder ASC, DepartmentFName ASC");

    if ($stmtDept) {
        while ($row = sqlsrv_fetch_array($stmtDept, SQLSRV_FETCH_ASSOC)) {
            $departments[] = [
                'id' => intval($row['DepartmentId']),
                'name' => $row['DepartmentFName']
            ];
        }
    }

    $designations = [];

    $stmtDesig = sqlsrv_query($conn, "SELECT DesignationId, DesignationsName FROM Designations WITH (NOLOCK) ORDER BY CASE WHEN SortOrder IS NULL THEN 1 ELSE 0 END, SortOrder ASC, DesignationsName ASC");

    if ($stmtDesig) {
        while ($row = sqlsrv_fetch_array($stmtDesig, SQLSRV_FETCH_ASSOC)) {
            $designations[] = [
                'id' => intval($row['DesignationId']),
                'name' => $row['DesignationsName']
            ];
        }
    }

    $mappingByDept = [];

    $sqlMap = "SELECT Id, UserId, DepartmentId, DesignationId, ParentDesignationId, IsActive, SortOrder FROM DepartmentDesignationMapping WITH (NOLOCK) WHERE IsActive = 1 AND UserId = ?";

    $stmtMap = sqlsrv_query($conn, $sqlMap, [$targetUserId]);

    if ($stmtMap) {
        while ($row = sqlsrv_fetch_array($stmtMap, SQLSRV_FETCH_ASSOC)) {
            $deptId = intval($row['DepartmentId']);

            if (!isset($mappingByDept[$deptId])) {
                $mappingByDept[$deptId] = [];
            }

            $mappingByDept[$deptId][] = [
                'designationId' => intval($row['DesignationId']),
                'parentDesignationId' => $row['ParentDesignationId'] !== null ? intval($row['ParentDesignationId']) : null,
                'sortOrder' => $row['SortOrder'] !== null ? intval($row['SortOrder']) : null
            ];
        }
    }

    echo json_encode([
        'success' => true,
        'targetUserId' => $targetUserId,
        'departments' => $departments,
        'designations' => $designations,
        'mappingByDept' => $mappingByDept
    ]);
}

function deleteDesignationHeadcountForMapping($conn, $userId, $deptId, $desigId) {
    $locStmt = sqlsrv_query($conn, "SELECT DISTINCT LocationId FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ?", [$userId, $deptId, $desigId]);
    
    if ($locStmt === false) {
        return false;
    }

    $locations = [];
    
    while ($row = sqlsrv_fetch_array($locStmt, SQLSRV_FETCH_ASSOC)) {
        $locations[] = (int)$row['LocationId'];
    }

    sqlsrv_free_stmt($locStmt);

    if (empty($locations)) {
        return [];
    }

    $delStmt = sqlsrv_query($conn, "DELETE FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ?", [$userId, $deptId, $desigId]);
    
    if ($delStmt === false) {
        return false;
    }

    $deptUpdateSql = "UPDATE DepartmentLocationHeadCount SET StandardHeadCount = (SELECT ISNULL(SUM(DDL.StandardHeadCount), 0) FROM DepartmentDesignationLocationHeadCount DDL WHERE DDL.UserId = ? AND DDL.DepartmentId = ? AND DDL.LocationId = ? ), UpdatedOn = GETDATE() WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?";

    foreach ($locations as $locId) {
        $st = sqlsrv_query($conn, $deptUpdateSql, [$userId, $deptId, $locId, $userId, $deptId, $locId]);
        if ($st === false) return false;
        sqlsrv_free_stmt($st);
    }

    return $locations;
}

// Add / Update Department - Designation mapping
function handleSaveDepartmentDesignationMapping($input) {
    $conn = getSQLServer();

    $loggedInUserId = intval($_SESSION['userId'] ?? 0);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            echo json_encode([
                'success' => false,
                'message' => 'Target UserId is required'
            ]);
            return;
        }
    } else {
        $targetUserId = $loggedInUserId;
    }

    $checkUserSql = "SELECT UserId FROM SystemUsers WHERE UserId = ? AND RecordStatus = 1";

    $checkUserStmt = sqlsrv_query($conn, $checkUserSql, [$targetUserId]);

    $targetUser = $checkUserStmt ? sqlsrv_fetch_array($checkUserStmt, SQLSRV_FETCH_ASSOC) : null;

    if (!$targetUser) {
        echo json_encode([
            'success' => false,
            'message' => 'Invalid target user'
        ]);
        return;
    }

    $items = isset($input['items']) ? $input['items'] : [];

    if (empty($items)) {
        echo json_encode([
            'success' => false,
            'message' => 'No items to save'
        ]);
        return;
    }

    $success = true;
    $errors = [];

    foreach ($items as $item) {
        $deptId = intval($item['departmentId'] ?? 0);
        $desigId = intval($item['designationId'] ?? 0);

        $parentDesigId = isset($item['parentDesignationId']) && $item['parentDesignationId'] !== '' && $item['parentDesignationId'] !== null ? intval($item['parentDesignationId']) : null;

        $isActive = !empty($item['isActive']) ? 1 : 0;

        $sortOrder = isset($item['sortOrder']) && $item['sortOrder'] !== '' ? intval($item['sortOrder']) : null;

        if ($deptId <= 0 || $desigId <= 0) {
            $errors[] = [
                'departmentId' => $deptId,
                'designationId' => $desigId,
                'reason' => 'invalid_ids'
            ];

            $success = false;
            continue;
        }

        $checkSql = "SELECT Id, UserId FROM DepartmentDesignationMapping WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ?";

        $checkStmt = sqlsrv_query($conn, $checkSql, [$targetUserId, $deptId, $desigId]);

        $existingRow = $checkStmt ? sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC) : null;

        if ($existingRow) {
            $sql = "UPDATE DepartmentDesignationMapping SET ParentDesignationId = ?, IsActive = ?, SortOrder = ?, UpdatedAt = GETDATE() WHERE Id = ? AND UserId = ?";
            $params = [$parentDesigId, $isActive, $sortOrder, $existingRow['Id'], $targetUserId];
        } else {
            $sql = "INSERT INTO DepartmentDesignationMapping (UserId, DepartmentId, DesignationId, ParentDesignationId, IsActive, SortOrder, CreatedAt) VALUES (?, ?, ?, ?, ?, ?, GETDATE())";
            $params = [$targetUserId, $deptId, $desigId, $parentDesigId, $isActive, $sortOrder];
        }

        $stmt = sqlsrv_query($conn, $sql, $params);

        if (!$stmt) {
            $success = false;
            $errors[] = [
                'departmentId' => $deptId,
                'designationId' => $desigId,
                'errors' => sqlsrv_errors()
            ];
        }
    }

    echo json_encode([
        'success' => $success,
        'message' => $success ? 'Mapping saved successfully' : 'Some mappings failed to save',
        'errors' => $errors
    ]);
}


// Delete Department - Designation mapping and its headcount
function handleDeleteDepartmentDesignationMapping($input) {
    $conn = getSQLServer();

    $loggedInUserId = intval($_SESSION['userId'] ?? 0);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            echo json_encode([
                'success' => false,
                'message' => 'Target UserId is required'
            ]);
            return;
        }
    } else {
        $targetUserId = $loggedInUserId;
    }

    $departmentId = intval($input['departmentId'] ?? 0);
    $designationId = intval($input['designationId'] ?? 0);

    if ($departmentId <= 0 || $designationId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Invalid Department or Designation.'
        ]);
        return;
    }

    // Verify target user
    $checkUserSql = "SELECT UserId FROM SystemUsers WHERE UserId = ? AND RecordStatus = 1";

    $checkUserStmt = sqlsrv_query($conn, $checkUserSql, [$targetUserId]);

    $targetUser = $checkUserStmt ? sqlsrv_fetch_array($checkUserStmt, SQLSRV_FETCH_ASSOC) : null;

    if (!$targetUser) {
        echo json_encode([
            'success' => false,
            'message' => 'Invalid target user'
        ]);
        return;
    }

    // Start transaction so both changes succeed or fail together
    if (!sqlsrv_begin_transaction($conn)) {
        echo json_encode([
            'success' => false,
            'message' => 'Unable to start database transaction.',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    // Step 1: Deactivate the department-designation mapping
    $mappingSql = "UPDATE DepartmentDesignationMapping SET IsActive = 0, UpdatedAt = GETDATE() WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ?";

    $mappingStmt = sqlsrv_query($conn, $mappingSql, [$targetUserId, $departmentId, $designationId]);

    if ($mappingStmt === false) {
        sqlsrv_rollback($conn);
        echo json_encode([
            'success' => false,
            'message' => 'Unable to deactivate mapping.',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    // Step 2: Collect the locations that have headcount for this designation (needed to recalculate department totals)
    $locStmt = sqlsrv_query($conn, "SELECT DISTINCT LocationId FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ?", [$targetUserId, $departmentId, $designationId]);

    if ($locStmt === false) {
        sqlsrv_rollback($conn);
        echo json_encode([
            'success' => false,
            'message' => 'Unable to read designation headcount locations.',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    $affectedLocations = [];
    while ($locRow = sqlsrv_fetch_array($locStmt, SQLSRV_FETCH_ASSOC)) {
        $affectedLocations[] = (int)$locRow['LocationId'];
    }
    sqlsrv_free_stmt($locStmt);

    // Step 3: Delete the associated designation headcount
    $headcountSql = "DELETE FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ?";

    $headcountStmt = sqlsrv_query($conn, $headcountSql, [$targetUserId, $departmentId, $designationId]);

    if ($headcountStmt === false) {
        sqlsrv_rollback($conn);
        echo json_encode([
            'success' => false,
            'message' => 'Mapping could not be removed because headcount deletion failed.',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    $deletedHeadcountRows = sqlsrv_rows_affected($headcountStmt);

    // Step 4: Recalculate department headcount per location as the sum of the remaining designation headcounts
    $deptUpdateSql = "UPDATE DepartmentLocationHeadCount
        SET StandardHeadCount = (
                SELECT ISNULL(SUM(DDL.StandardHeadCount), 0)
                FROM DepartmentDesignationLocationHeadCount DDL
                WHERE DDL.UserId = ? AND DDL.DepartmentId = ? AND DDL.LocationId = ?
            ),
            UpdatedOn = GETDATE()
        WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?";

    foreach ($affectedLocations as $locationId) {
        $deptStmt = sqlsrv_query($conn, $deptUpdateSql, [$targetUserId, $departmentId, $locationId, $targetUserId, $departmentId, $locationId]);

        if ($deptStmt === false) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Mapping could not be removed because department headcount update failed.',
                'errors' => sqlsrv_errors()
            ]);
            return;
        }
        sqlsrv_free_stmt($deptStmt);
    }

    if (!sqlsrv_commit($conn)) {
        sqlsrv_rollback($conn);
        echo json_encode([
            'success' => false,
            'message' => 'Unable to commit mapping deletion.',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    echo json_encode([
        'success' => true,
        'message' => 'Mapping and associated designation headcount removed successfully.',
        'deletedHeadcountRows' => $deletedHeadcountRows,
        'updatedLocations' => $affectedLocations
    ]);
}


function AutoDepartmentDesignationMappings($sqlConn, $targetUserId, $locationList, $companyList, $departmentList) {
    $targetUserId = (int)$targetUserId;

    $sqlEmployees = "SELECT DISTINCT DepartmentId, Designation AS DesignationId FROM Employees WHERE Location IN ($locationList) AND CompanyId IN ($companyList) AND DepartmentId IN ($departmentList) AND Status = 'Working' AND DepartmentId IS NOT NULL AND Designation IS NOT NULL";

    $stmtEmployees = sqlsrv_query($sqlConn, $sqlEmployees);

    if ($stmtEmployees === false) {
        error_log(print_r(sqlsrv_errors(), true));
        return false;
    }

    $sqlExisting = "SELECT DepartmentId, DesignationId FROM DepartmentDesignationMapping WHERE UserId = ?";

    $stmtExisting = sqlsrv_query($sqlConn, $sqlExisting, [$targetUserId]);

    if ($stmtExisting === false) {
        error_log(print_r(sqlsrv_errors(), true));
        return false;
    }

    $existingMappings = [];

    while ($row = sqlsrv_fetch_array($stmtExisting, SQLSRV_FETCH_ASSOC)) {
        $key = (int)$row['DepartmentId'] . '_' . (int)$row['DesignationId'];
        $existingMappings[$key] = true;
    }

    while ($row = sqlsrv_fetch_array($stmtEmployees, SQLSRV_FETCH_ASSOC)) {
        $departmentId = (int)$row['DepartmentId'];
        $designationId = (int)$row['DesignationId'];

        $key = $departmentId . '_' . $designationId;

        if (isset($existingMappings[$key])) {
            continue;
        }

        $sqlInsert = "INSERT INTO DepartmentDesignationMapping (DepartmentId, DesignationId, IsActive, UserId) VALUES (?, ?, 1, ?)";

        $params = [$departmentId, $designationId, $targetUserId];

        $stmtInsert = sqlsrv_query($sqlConn, $sqlInsert, $params);

        if ($stmtInsert === false) {
            error_log(print_r(sqlsrv_errors(), true));
            return false;
        }

        $existingMappings[$key] = true;
    }

    return true;
}

function resolveDepartmentGroupScopeIds($conn, $input) {
    $loggedInUserId = (int)($_SESSION['userId'] ?? 0);
    $targetUserId = $loggedInUserId;
    $isMaster = !empty($_SESSION['isMaster']);

    if ($isMaster) {
        $targetUserId = (int)($input['targetUserId'] ?? $input['subadmin_user_id'] ?? $loggedInUserId);
        if ($targetUserId <= 0) {
            $targetUserId = $loggedInUserId;
        }
    }

    if ($isMaster && $targetUserId !== $loggedInUserId) {
        $stmt = sqlsrv_query($conn, "SELECT DepartmentId FROM UserDepartments WHERE UserId = ?", [$targetUserId]);
        if ($stmt === false) {
            return false;
        }

        $departments = [];
        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $departments[] = (int)$row['DepartmentId'];
        }
    } else {
        $departments = $_SESSION['departments'] ?? [];
    }

    $ids = array_values(array_unique(array_filter(
        array_map('intval', $departments),
        function ($id) {
            return $id > 0;
        }
    )));

    if (empty($ids)) {
        $stmt = sqlsrv_query($conn, "SELECT DepartmentId FROM Departments WITH (NOLOCK) WHERE RecordStatus = 1");
        if ($stmt === false) {
            return false;
        }

        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $ids[] = (int)$row['DepartmentId'];
        }
    }

    return $ids;
}

function handleGetDepartmentGroups($input = []) {
    $conn = getSQLServer();

    $loggedInUserId = (int)($_SESSION['userId'] ?? 0);
    $isMaster = !empty($_SESSION['isMaster']);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $targetUserId = $isMaster ? (int)($input['targetUserId'] ?? 0) : $loggedInUserId;

    if ($targetUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Target user is required'
        ]);
        return;
    }

    $sql = "SELECT g.GroupId, g.GroupName, g.SortOrder, g.Status, g.CreatedAt, g.UpdatedAt, (SELECT COUNT(DISTINCT m.DepartmentId) FROM DepartmentGroupMapping m WHERE m.GroupId = g.GroupId AND m.Status = 1) AS DepartmentCount FROM DepartmentGroups g WHERE g.UserId = ? ORDER BY g.SortOrder, g.GroupId";

    $stmt = sqlsrv_query($conn, $sql, [$targetUserId]);

    if ($stmt === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to fetch department groups'
        ]);
        return;
    }

    $groups = [];

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $groups[] = [
            'GroupId' => (int)$row['GroupId'],
            'GroupName' => $row['GroupName'],
            'SortOrder' => (int)$row['SortOrder'],
            'Status' => (int)$row['Status'],
            'DepartmentCount' => (int)$row['DepartmentCount']
        ];
    }

    echo json_encode([
        'success' => true,
        'data' => $groups
    ]);
}

function handleSaveDepartmentGroup($input) {
    $conn = getSQLServer();

    $loggedInUserId = (int)($_SESSION['userId'] ?? 0);
    $isMaster = !empty($_SESSION['isMaster']);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $targetUserId = $isMaster ? (int)($input['targetUserId'] ?? 0) : $loggedInUserId;

    if ($targetUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Target user is required'
        ]);
        return;
    }

    $groupId = (int)($input['groupId'] ?? 0);
    $groupName = trim($input['groupName'] ?? '');
    $sortOrder = (int)($input['sortOrder'] ?? 0);
    $departmentIds = $input['departmentIds'] ?? [];

    if ($groupName === '') {
        echo json_encode([
            'success' => false,
            'message' => 'Group name is required'
        ]);
        return;
    }

    if (!is_array($departmentIds)) {
        echo json_encode([
            'success' => false,
            'message' => 'Department IDs must be an array'
        ]);
        return;
    }

    // Keep only unique, positive department IDs.
    $departmentIds = array_values(array_unique(
        array_filter(
            array_map('intval', $departmentIds),
            function ($id) {
                return $id > 0;
            }
        )
    ));

    $allowedDepartmentIds = resolveDepartmentGroupScopeIds($conn, $input);

    if ($allowedDepartmentIds === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to resolve department access'
        ]);
        return;
    }

    $invalidDepartmentIds = array_diff($departmentIds, $allowedDepartmentIds);

    if (!empty($invalidDepartmentIds)) {
        echo json_encode([
            'success' => false,
            'message' => 'Invalid department selection'
        ]);
        return;
    }

    if (!empty($departmentIds)) {
        $in = implode(',', array_fill(0, count($departmentIds), '?'));
        $duplicateSql = "SELECT DISTINCT m.DepartmentId, d.DepartmentFName, g.GroupName FROM DepartmentGroupMapping m INNER JOIN DepartmentGroups g ON g.GroupId = m.GroupId INNER JOIN Departments d ON d.DepartmentId = m.DepartmentId WHERE g.UserId = ? AND g.Status = 1 AND m.Status = 1 AND m.GroupId <> ? AND m.DepartmentId IN ($in) ORDER BY d.DepartmentFName, g.GroupName";
        $duplicateStmt = sqlsrv_query($conn, $duplicateSql, array_merge([$targetUserId, $groupId], $departmentIds));

        if ($duplicateStmt === false) {
            echo json_encode([
                'success' => false,
                'message' => 'Failed to validate department group assignments'
            ]);
            return;
        }

        $conflicts = [];
        while ($row = sqlsrv_fetch_array($duplicateStmt, SQLSRV_FETCH_ASSOC)) {
            $conflicts[] = [
                'departmentId' => (int)$row['DepartmentId'],
                'departmentName' => $row['DepartmentFName'],
                'groupName' => $row['GroupName']
            ];
        }

        if (!empty($conflicts)) {
            echo json_encode([
                'success' => false,
                'message' => 'Some selected departments are already assigned to another active group',
                'conflicts' => $conflicts
            ]);
            return;
        }
    }

    if (!sqlsrv_begin_transaction($conn)) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to start transaction'
        ]);
        return;
    }

    // UPDATE existing group.
    if ($groupId > 0) {
        $checkSql = "SELECT GroupId FROM DepartmentGroups WHERE GroupId = ? AND UserId = ? AND Status = 1";

        $checkStmt = sqlsrv_query($conn, $checkSql, [$groupId, $targetUserId]);

        if ($checkStmt === false ||
            !sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC)) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Department group not found'
            ]);
            return;
        }

        $sql = "UPDATE DepartmentGroups SET GroupName = ?, SortOrder = ?, UpdatedAt = GETDATE() WHERE GroupId = ? AND UserId = ? AND Status = 1";

        $stmt = sqlsrv_query($conn, $sql, [$groupName, $sortOrder, $groupId, $targetUserId]);

        if ($stmt === false) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Failed to update department group'
            ]);
            return;
        }
    } else {
        $sql = "INSERT INTO DepartmentGroups (UserId, GroupName, SortOrder, Status, CreatedAt) OUTPUT INSERTED.GroupId VALUES (?, ?, ?, 1, GETDATE())";

        $stmt = sqlsrv_query($conn, $sql, [$targetUserId, $groupName, $sortOrder]);

        if ($stmt === false) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Failed to create department group'
            ]);
            return;
        }

        $row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC);

        if (!$row) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Failed to get new group ID'
            ]);
            return;
        }

        $groupId = (int)$row['GroupId'];
    }

    $sql = "SELECT DISTINCT DepartmentId FROM DepartmentGroupMapping WHERE GroupId = ?";

    $stmt = sqlsrv_query($conn, $sql, [$groupId]);

    if ($stmt === false) {
        sqlsrv_rollback($conn);
        echo json_encode([
            'success' => false,
            'message' => 'Failed to fetch department mappings'
        ]);
        return;
    }

    $existingIds = [];

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $existingIds[] = (int)$row['DepartmentId'];
    }

    foreach ($departmentIds as $departmentId) {
        if (in_array($departmentId, $existingIds, true)) {
            $sql = "UPDATE DepartmentGroupMapping SET Status = 1, UpdatedAt = GETDATE() WHERE GroupId = ? AND DepartmentId = ? AND Status <> 1";

            $stmt = sqlsrv_query($conn, $sql, [$groupId, $departmentId]);
        } else {
            $sql = "INSERT INTO DepartmentGroupMapping (GroupId, DepartmentId, Status, CreatedAt) VALUES (?, ?, 1, GETDATE())";

            $stmt = sqlsrv_query($conn, $sql, [$groupId, $departmentId]);
        }

        if ($stmt === false) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Failed to save department mapping'
            ]);
            return;
        }
    }

    // Deactivate only mappings that are no longer selected.
    foreach ($existingIds as $departmentId) {
        if (!in_array($departmentId, $departmentIds, true)) {
            $sql = "UPDATE DepartmentGroupMapping SET Status = 0, UpdatedAt = GETDATE() WHERE GroupId = ? AND DepartmentId = ? AND Status = 1";

            $stmt = sqlsrv_query($conn, $sql, [$groupId, $departmentId]);

            if ($stmt === false) {
                sqlsrv_rollback($conn);
                echo json_encode([
                    'success' => false,
                    'message' => 'Failed to deactivate department mapping'
                ]);
                return;
            }
        }
    }

    if (!sqlsrv_commit($conn)) {
        sqlsrv_rollback($conn);
        echo json_encode([
            'success' => false,
            'message' => 'Failed to save department group'
        ]);
        return;
    }

    echo json_encode([
        'success' => true,
        'message' => 'Department group saved successfully',
        'groupId' => $groupId
    ]);
}

function handleDeleteDepartmentGroup($input) {
    $conn = getSQLServer();

    $loggedInUserId = (int)($_SESSION['userId'] ?? 0);
    $isMaster = !empty($_SESSION['isMaster']);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $targetUserId = $isMaster ? (int)($input['targetUserId'] ?? 0) : $loggedInUserId;

    $groupId = (int)($input['groupId'] ?? 0);

    if ($targetUserId <= 0 || $groupId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Group ID and target user are required'
        ]);
        return;
    }

    $sql = "UPDATE DepartmentGroups SET Status = 0, UpdatedAt = GETDATE() WHERE GroupId = ? AND UserId = ? AND Status = 1";

    $stmt = sqlsrv_query($conn, $sql, [$groupId, $targetUserId]);

    if ($stmt === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to deactivate department group'
        ]);
        return;
    }

    if (sqlsrv_rows_affected($stmt) === 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Active department group not found'
        ]);
        return;
    }

    echo json_encode([
        'success' => true,
        'message' => 'Department group deactivated successfully'
    ]);
}

function handleSetDepartmentGroupStatus($input) {
    $conn = getSQLServer();
    $loggedInUserId = (int)($_SESSION['userId'] ?? 0);
    $isMaster = !empty($_SESSION['isMaster']);
    $targetUserId = $isMaster ? (int)($input['targetUserId'] ?? 0) : $loggedInUserId;
    $groupId = (int)($input['groupId'] ?? 0);
    $status = isset($input['status']) ? (int)$input['status'] : -1;

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    if ($targetUserId <= 0 || $groupId <= 0 || !in_array($status, [0, 1], true)) {
        echo json_encode([
            'success' => false,
            'message' => 'Group, target user, and valid status are required'
        ]);
        return;
    }

    if ($status === 1) {
        $conflictSql = "SELECT TOP 1 m.DepartmentId FROM DepartmentGroupMapping m INNER JOIN DepartmentGroups g ON g.GroupId = m.GroupId WHERE g.GroupId = ? AND g.UserId = ? AND m.Status = 1 AND EXISTS (SELECT 1 FROM DepartmentGroupMapping otherMapping INNER JOIN DepartmentGroups otherGroup ON otherGroup.GroupId = otherMapping.GroupId WHERE otherMapping.DepartmentId = m.DepartmentId AND otherMapping.Status = 1 AND otherGroup.UserId = g.UserId AND otherGroup.Status = 1 AND otherGroup.GroupId <> g.GroupId)";
        $conflictStmt = sqlsrv_query($conn, $conflictSql, [$groupId, $targetUserId]);

        if ($conflictStmt === false) {
            echo json_encode([
                'success' => false,
                'message' => 'Failed to validate department group assignments'
            ]);
            return;
        }

        if (sqlsrv_fetch_array($conflictStmt, SQLSRV_FETCH_ASSOC)) {
            echo json_encode([
                'success' => false,
                'message' => 'Cannot activate this group because one or more departments are assigned to another active group'
            ]);
            return;
        }
    }

    $sql = "UPDATE DepartmentGroups SET Status = ?, UpdatedAt = GETDATE() WHERE GroupId = ? AND UserId = ?";
    $stmt = sqlsrv_query($conn, $sql, [$status, $groupId, $targetUserId]);

    if ($stmt === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to update department group status'
        ]);
        return;
    }

    if (sqlsrv_rows_affected($stmt) === 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Department group not found'
        ]);
        return;
    }

    echo json_encode([
        'success' => true,
        'message' => $status === 1 ? 'Department group activated successfully' : 'Department group deactivated successfully'
    ]);
}



function handleGetGroupDepartments($input = []) {
    $conn = getSQLServer();

    $loggedInUserId = (int)($_SESSION['userId'] ?? 0);
    $isMaster = !empty($_SESSION['isMaster']);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $targetUserId = $isMaster ? (int)($input['targetUserId'] ?? 0) : $loggedInUserId;

    $groupId = (int)($input['groupId'] ?? 0);

    if ($targetUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Target user is required'
        ]);
        return;
    }

    $departmentIds = resolveDepartmentGroupScopeIds($conn, $input);

    if ($departmentIds === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to resolve department access'
        ]);
        return;
    }

    if (empty($departmentIds)) {
        echo json_encode([
            'success' => true,
            'data' => []
        ]);
        return;
    }

    $inClause = implode(',', array_fill(0, count($departmentIds), '?'));

    // Validate the group when editing.
    if ($groupId > 0) {
        $checkSql = "SELECT GroupId FROM DepartmentGroups WHERE GroupId = ? AND UserId = ? AND Status = 1";

        $checkStmt = sqlsrv_query($conn, $checkSql, [$groupId, $targetUserId]);

        if ($checkStmt === false || !sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC)) {
            echo json_encode([
                'success' => false,
                'message' => 'Department group not found'
            ]);
            return;
        }
    }

    $sql = "SELECT DepartmentId, DepartmentFName, SortOrder FROM Departments WHERE RecordStatus = 1 AND DepartmentId IN ($inClause) ORDER BY CASE WHEN SortOrder IS NULL THEN 1 ELSE 0 END, SortOrder, DepartmentFName";

    $stmt = sqlsrv_query($conn, $sql, $departmentIds);

    if ($stmt === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to fetch departments'
        ]);
        return;
    }

    $allDepartments = [];

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $allDepartments[] = $row;
    }

    // Fetch departments already assigned to active groups of this user.
    $assignedSql = "SELECT m.DepartmentId, m.GroupId, g.GroupName FROM DepartmentGroupMapping m INNER JOIN DepartmentGroups g ON g.GroupId = m.GroupId WHERE g.UserId = ? AND g.Status = 1 AND m.Status = 1";

    $assignedStmt = sqlsrv_query($conn, $assignedSql, [$targetUserId]);

    if ($assignedStmt === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to fetch assigned departments'
        ]);
        return;
    }

    $assignedToOtherGroups = [];
    $assignedToCurrentGroup = [];
    $assignedGroupNames = [];

    while ($row = sqlsrv_fetch_array($assignedStmt, SQLSRV_FETCH_ASSOC)) {
        $departmentId = (int)$row['DepartmentId'];
        $assignedGroupId = (int)$row['GroupId'];

        if ($groupId > 0 && $assignedGroupId === $groupId) {
            $assignedToCurrentGroup[$departmentId] = true;
        } else {
            $assignedToOtherGroups[$departmentId] = true;
            $assignedGroupNames[$departmentId] = $row['GroupName'];
        }
    }

    // Include all in-scope active departments; mark assignments that belong to another active group.
    $departments = [];

    foreach ($allDepartments as $row) {
        $departmentId = (int)$row['DepartmentId'];
        $row['IsAssigned'] = isset($assignedToCurrentGroup[$departmentId]) ? 1 : 0;
        $row['IsAssignedToOtherGroup'] = isset($assignedToOtherGroups[$departmentId]) ? 1 : 0;
        $row['AssignedGroupName'] = $assignedGroupNames[$departmentId] ?? null;
        $departments[] = $row;
    }

    foreach ($departments as &$row) {
        $row['DepartmentId'] = (int)$row['DepartmentId'];
        $row['SortOrder'] = (int)$row['SortOrder'];
        $row['IsAssigned'] = (int)$row['IsAssigned'];
        $row['IsAssignedToOtherGroup'] = (int)$row['IsAssignedToOtherGroup'];
    }
    unset($row);

    echo json_encode([
        'success' => true,
        'data' => $departments
    ]);
}

function handleGetCustomLocationGroups($input = []) {
    if (empty($_SESSION['userId']) || empty($_SESSION['isMaster'])) {
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'message' => 'Access denied'
        ]);
        return;
    }

    $conn = getSQLServer();

    $sql = "SELECT GroupId, GroupName, Status, CreatedAt, UpdatedAt FROM CustomLocationGroups ORDER BY GroupName ASC";

    $stmt = sqlsrv_query($conn, $sql);

    if ($stmt === false) {
        error_log('handleGetCustomLocationGroups: ' . print_r(sqlsrv_errors(), true));
        echo json_encode([
            'success' => false,
            'message' => 'Failed to fetch custom location groups'
        ]);
        return;
    }

    $groups = [];
    $groupIds = [];

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {

        $groupId = (int)$row['GroupId'];

        $groups[$groupId] = [
            'GroupId' => $groupId,
            'GroupName' => $row['GroupName'],
            'Status' => (int)$row['Status'],
            'CreatedAt' => $row['CreatedAt'] instanceof DateTime ? $row['CreatedAt']->format('Y-m-d H:i:s') : $row['CreatedAt'],
            'UpdatedAt' => $row['UpdatedAt'] instanceof DateTime ? $row['UpdatedAt']->format('Y-m-d H:i:s') : $row['UpdatedAt'],
            'LocationIds' => [],
            'Locations' => []
        ];

        $groupIds[] = $groupId;
    }

    if (!empty($groupIds)) {
        $placeholders = implode(',', array_fill(0, count($groupIds), '?'));

        $mappingSql = "SELECT GroupId, LocationId, LocationName FROM CustomLocationGroupMapping WHERE GroupId IN ($placeholders) ORDER BY LocationName ASC";

        $mappingStmt = sqlsrv_query($conn, $mappingSql, $groupIds);

        if ($mappingStmt === false) {
            error_log('handleGetCustomLocationGroups mapping error: ' . print_r(sqlsrv_errors(), true));
            echo json_encode([
                'success' => false,
                'message' => 'Failed to fetch group locations'
            ]);
            return;
        }

        while ($row = sqlsrv_fetch_array($mappingStmt, SQLSRV_FETCH_ASSOC)) {
            $groupId = (int)$row['GroupId'];

            if (isset($groups[$groupId])) {
                $groups[$groupId]['LocationIds'][] = (int)$row['LocationId'];
                $groups[$groupId]['Locations'][] = [
                    'location_id' => (int)$row['LocationId'],
                    'location_name' => $row['LocationName']
                ];
            }
        }
    }

    echo json_encode([
        'success' => true,
        'data' => array_values($groups)
    ]);
}

function handleSaveCustomLocationGroup($input) {
    if (empty($_SESSION['userId']) || empty($_SESSION['isMaster'])) {
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'message' => 'Access denied'
        ]);
        return;
    }

    $conn = getSQLServer();

    $groupId = (int)($input['groupId'] ?? 0);
    $groupName = trim($input['groupName'] ?? '');
    $locationIds = $input['locationIds'] ?? [];

    // Validate group name.
    if ($groupName === '') {
        echo json_encode([
            'success' => false,
            'message' => 'Group name is required'
        ]);
        return;
    }

    if (mb_strlen($groupName) > 100) {
        echo json_encode([
            'success' => false,
            'message' => 'Group name cannot exceed 100 characters'
        ]);
        return;
    }

    if (!is_array($locationIds) || empty($locationIds)) {
        echo json_encode([
            'success' => false,
            'message' => 'Please select at least one location'
        ]);
        return;
    }

    $locationIds = array_values(array_unique(
        array_filter(
            array_map('intval', $locationIds),
            function ($id) {
                return $id > 0;
            }
        )
    ));

    if (empty($locationIds)) {
        echo json_encode([
            'success' => false,
            'message' => 'Invalid location selection'
        ]);
        return;
    }

    $placeholders = implode(',', array_fill(0, count($locationIds), '?'));

    $validateSql = "SELECT LocationId FROM Locations WHERE IsActive = 1 AND LocationId IN ($placeholders)";

    $validateStmt = sqlsrv_query($conn, $validateSql, $locationIds);

    if ($validateStmt === false) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to validate selected locations'
        ]);
        return;
    }

    $validLocationIds = [];

    while ($row = sqlsrv_fetch_array($validateStmt, SQLSRV_FETCH_ASSOC)) {
        $validLocationIds[] = (int)$row['LocationId'];
    }

    if (count($validLocationIds) !== count($locationIds)) {
        echo json_encode([
            'success' => false,
            'message' => 'One or more selected locations are invalid or inactive'
        ]);
        return;
    }

    if (!sqlsrv_begin_transaction($conn)) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to start transaction'
        ]);
        return;
    }

    if ($groupId > 0) {
        $checkSql = "SELECT GroupId FROM CustomLocationGroups WHERE GroupId = ?";

        $checkStmt = sqlsrv_query($conn, $checkSql, [$groupId]);

        if ($checkStmt === false || !sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC)) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Custom location group not found'
            ]);
            return;
        }

        $updateSql = "UPDATE CustomLocationGroups SET GroupName = ?, UpdatedAt = GETDATE() WHERE GroupId = ?";

        $updateStmt = sqlsrv_query($conn, $updateSql, [$groupName, $groupId]);

        if ($updateStmt === false) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Failed to update custom location group'
            ]);
            return;
        }

    } else {
        $insertGroupSql = "INSERT INTO CustomLocationGroups (GroupName, Status, CreatedAt) OUTPUT INSERTED.GroupId VALUES (?, 1, GETDATE())";

        $insertGroupStmt = sqlsrv_query($conn, $insertGroupSql, [$groupName]);

        if ($insertGroupStmt === false) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Failed to create custom location group'
            ]);
            return;
        }

        $newGroup = sqlsrv_fetch_array($insertGroupStmt, SQLSRV_FETCH_ASSOC);

        if (!$newGroup) {
            sqlsrv_rollback($conn);
            echo json_encode([
                'success' => false,
                'message' => 'Failed to get new group ID'
            ]);
            return;
        }

        $groupId = (int)$newGroup['GroupId'];
    }

    $existingSql = "SELECT LocationId FROM CustomLocationGroupMapping WHERE GroupId = ?";

    $existingStmt = sqlsrv_query($conn, $existingSql, [$groupId]);

    if ($existingStmt === false) {
        sqlsrv_rollback($conn);
        echo json_encode([
            'success' => false,
            'message' => 'Failed to fetch existing location mappings'
        ]);

        return;
    }

    $existingLocationIds = [];
    while ($row = sqlsrv_fetch_array($existingStmt, SQLSRV_FETCH_ASSOC)) {
        $existingLocationIds[] = (int)$row['LocationId'];
    }

    $existingLocationIds = array_values(array_unique($existingLocationIds));

    $locationsToRemove = array_diff($existingLocationIds, $locationIds);

    foreach ($locationsToRemove as $locationId) {
        $deleteSql = "DELETE FROM CustomLocationGroupMapping WHERE GroupId = ? AND LocationId = ?";

        $deleteStmt = sqlsrv_query($conn, $deleteSql, [$groupId, $locationId]);

        if ($deleteStmt === false) {
            sqlsrv_rollback($conn);

            echo json_encode([
                'success' => false,
                'message' => 'Failed to remove location from group'
            ]);
            
            return;
        }
    }

    $locationsToAdd = array_diff($locationIds, $existingLocationIds);

    foreach ($locationsToAdd as $locationId) {
        $insertMappingSql = "INSERT INTO CustomLocationGroupMapping (GroupId, LocationId, LocationName, UpdatedAt) SELECT ?, LocationId, LocationName, GETDATE() FROM Locations WHERE LocationId = ? AND IsActive = 1 ";

        $insertMappingStmt = sqlsrv_query($conn, $insertMappingSql, [$groupId, $locationId]);

        if ($insertMappingStmt === false || sqlsrv_rows_affected($insertMappingStmt) !== 1) {
            sqlsrv_rollback($conn);

            echo json_encode([
                'success' => false,
                'message' => 'Failed to add location to group'
            ]);
           
            return;
        }
    }

    $syncSql = "UPDATE M SET M.LocationName = L.LocationName, M.UpdatedAt = GETDATE() FROM CustomLocationGroupMapping M INNER JOIN Locations L ON L.LocationId = M.LocationId WHERE M.GroupId = ?";

    $syncStmt = sqlsrv_query($conn, $syncSql, [$groupId]);

    if ($syncStmt === false) {
        sqlsrv_rollback($conn);

        echo json_encode([
            'success' => false,
            'message' => 'Failed to synchronize location names'
        ]);

        return;
    }

    if (!sqlsrv_commit($conn)) {
        sqlsrv_rollback($conn);
        echo json_encode([
            'success' => false,
            'message' => 'Failed to save custom location group'
        ]);
        return;
    }

    echo json_encode([
        'success' => true,
        'message' => 'Custom location group saved successfully',
        'groupId' => $groupId
    ]);
}

function handleSetCustomLocationGroupStatus($input) {
    if (empty($_SESSION['userId']) || empty($_SESSION['isMaster'])) {
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'message' => 'Access denied'
        ]);
        return;
    }

    $conn = getSQLServer();

    $groupId = (int)($input['groupId'] ?? 0);
    $status = isset($input['status']) ? (int)$input['status'] : -1;

    if ($groupId <= 0 || !in_array($status, [0, 1], true)) {
        echo json_encode([
            'success' => false,
            'message' => 'Valid group ID and status are required'
        ]);
        return;
    }

    $sql = "UPDATE CustomLocationGroups SET Status = ?, UpdatedAt = GETDATE() WHERE GroupId = ?";

    $stmt = sqlsrv_query($conn, $sql, [$status, $groupId]);

    if ($stmt === false) {
        error_log('handleSetCustomLocationGroupStatus: ' . print_r(sqlsrv_errors(), true));

        echo json_encode([
            'success' => false,
            'message' => 'Failed to update group status'
        ]);
        return;
    }

    if (sqlsrv_rows_affected($stmt) === 0) {
        $checkStmt = sqlsrv_query($conn, "SELECT GroupId FROM CustomLocationGroups WHERE GroupId = ?", [$groupId]);

        if ($checkStmt === false || !sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC)) {
            echo json_encode([
                'success' => false,
                'message' => 'Custom location group not found'
            ]);
            return;
        }
    }

    echo json_encode([
        'success' => true,
        'message' => $status === 1 ? 'Custom location group activated successfully' : 'Custom location group deactivated successfully'
    ]);
}

/**
 * Handle Dept Report - Get STD Headcounts
 */
function handleGetStdHC($input = []) {
    $sqlConn = getSQLServer();

    $loggedInUserId = intval($_SESSION['userId'] ?? 0);

    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            $targetUserId = $loggedInUserId;
        }
    } else {
        $targetUserId = $loggedInUserId;
    }

    $scope = resolveScope($sqlConn, $input);
    $locFilter = resolveLocationFilter($scope, $input);
    $locationList = $locFilter['list'];
    $departmentList = !empty($scope['departments']) ? implode(',', array_map('intval', $scope['departments'])) : '0';

    $sqlDepts = "SELECT D.DepartmentId, D.DepartmentFName AS DepartmentName, ISNULL(SUM(DLHC.StandardHeadCount), 0) AS std_hc FROM Departments D WITH (NOLOCK) LEFT JOIN DepartmentLocationHeadCount DLHC WITH (NOLOCK) ON DLHC.DepartmentId = D.DepartmentId AND DLHC.LocationId IN ($locationList) AND DLHC.UserId = ? WHERE D.DepartmentId IN ($departmentList) GROUP BY D.DepartmentId, D.DepartmentFName, D.SortOrder ORDER BY CASE WHEN D.SortOrder IS NULL THEN 1 ELSE 0 END, D.SortOrder ASC, D.DepartmentFName ASC";

    $stmt = sqlsrv_query($sqlConn, $sqlDepts, [$targetUserId]);

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = [
            'dept_id' => $row['DepartmentId'],
            'department_name' => $row['DepartmentName'],
            'std_hc' => intval($row['std_hc'])
        ];
    }

    $unitConfig = [
        'unit_name' => 'PSF',
        'unit_capacity' => '150 Tons'
    ];

    if ($locFilter['isAll']) {
        $unitConfig = [
            'unit_name' => 'All Locations',
            'unit_capacity' => ''
        ];
    } else {
        $sqlLoc = "SELECT LocationName AS unit_name, unit_capacity FROM Locations WHERE LocationId = " . intval($locFilter['single']);
        $stmtLoc = sqlsrv_query($sqlConn, $sqlLoc);
        if ($stmtLoc && $rowLoc = sqlsrv_fetch_array($stmtLoc, SQLSRV_FETCH_ASSOC)) {
            $unitConfig = [
                'unit_name' => $rowLoc['unit_name'] ?: 'PSF',
                'unit_capacity' => $rowLoc['unit_capacity'] ?: '150 Tons'
            ];
        }
    }

    echo json_encode([
        'success' => true,
        'data' => $data,
        'unit_config' => $unitConfig,
        'login_name' => $_SESSION['username'] ?? ''
    ]);
}


function handleGetDesignationStdHC($input = []) {
    $sqlConn = getSQLServer();

    $loggedInUserId = intval($_SESSION['userId'] ?? 0);

    if ($loggedInUserId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        return;
    }

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        $targetUserId = $targetUserId > 0 ? $targetUserId : $loggedInUserId;
    } else {
        $targetUserId = $loggedInUserId;
    }

    $scope = resolveScope($sqlConn, $input);
    $locFilter = resolveLocationFilter($scope, $input);

    $locationList = $locFilter['list'];
    $departmentList = !empty($scope['departments']) ? implode(',', array_map('intval', $scope['departments'])) : '0';

    $sqlDesig = "SELECT DDM.DepartmentId, DG.DesignationId, DG.DesignationsName, ISNULL(SUM(DDLHC.StandardHeadCount), 0) AS std_hc FROM DepartmentDesignationMapping DDM WITH (NOLOCK) INNER JOIN Designations DG WITH (NOLOCK) ON DDM.DesignationId = DG.DesignationId LEFT JOIN DepartmentDesignationLocationHeadCount DDLHC WITH (NOLOCK) ON DDLHC.DepartmentId = DDM.DepartmentId AND DDLHC.DesignationId = DDM.DesignationId AND DDLHC.LocationId IN ($locationList) AND DDLHC.UserId = ? WHERE DDM.IsActive = 1 AND DDM.UserId = ? AND DDM.DepartmentId IN ($departmentList) GROUP BY DDM.DepartmentId, DG.DesignationId, DG.DesignationsName, DG.SortOrder ORDER BY DDM.DepartmentId, CASE WHEN DG.SortOrder IS NULL THEN 1 ELSE 0 END, DG.SortOrder ASC, DG.DesignationsName ASC";

    $stmt = sqlsrv_query($sqlConn, $sqlDesig, [$targetUserId, $targetUserId]);

    if (!$stmt) {
        echo json_encode([
            'success' => false,
            'message' => 'Query failed (designation standard headcount)',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = [
            'dept_id' => intval($row['DepartmentId']),
            'designation_id' => intval($row['DesignationId']),
            'designation_name' => $row['DesignationsName'],
            'std_hc' => intval($row['std_hc'])
        ];
    }

    echo json_encode([
        'success' => true,
        'data' => $data
    ]);
}

function syncMasterUserHeadcount($sqlConn) {
    $biomaxuserid = 16;

    $stmt = sqlsrv_query($sqlConn, "SELECT DepartmentId, DesignationId, LocationId, StandardHeadCount FROM DepartmentDesignationLocationHeadCount WHERE UserId NOT IN (16, 37) AND StandardHeadCount IS NOT NULL");

    if ($stmt === false) {
        return [
            'success' => false,
            'message' => 'Failed to fetch headcount.',
            'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
        ];
    }

    $headcountArray = [];

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $key = $row['DepartmentId'] . '_' . $row['DesignationId'] . '_' . $row['LocationId'];

        if (!isset($headcountArray[$key])) {
            $headcountArray[$key] = [
                'DepartmentId' => $row['DepartmentId'],
                'DesignationId' => $row['DesignationId'],
                'LocationId' => $row['LocationId'],
                'StandardHeadCount' => 0
            ];
        }

        $headcountArray[$key]['StandardHeadCount'] += (int)$row['StandardHeadCount'];
    }

    sqlsrv_free_stmt($stmt);

    $departmentHeadcountArray = [];

    foreach ($headcountArray as $row) {
        $key = $row['DepartmentId'] . '_' . $row['LocationId'];

        if (!isset($departmentHeadcountArray[$key])) {
            $departmentHeadcountArray[$key] = [
                'DepartmentId' => $row['DepartmentId'],
                'LocationId' => $row['LocationId'],
                'StandardHeadCount' => 0
            ];
        }

        $departmentHeadcountArray[$key]['StandardHeadCount'] += $row['StandardHeadCount'];
    }

    if (sqlsrv_begin_transaction($sqlConn) === false) {
        return [
            'success' => false,
            'message' => 'Failed to start transaction.',
            'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
        ];
    }

    if ($biomaxuserid) {
        $updatedRecords = 0;
        $insertedRecords = 0;
        
        foreach ($headcountArray as $row) {
            $checkStmt = sqlsrv_query($sqlConn, "SELECT Id FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ? AND LocationId = ?", [ $biomaxuserid, $row['DepartmentId'], $row['DesignationId'], $row['LocationId']]);

            if ($checkStmt === false) {
                sqlsrv_rollback($sqlConn);

                return [
                    'success' => false,
                    'message' => 'Failed to check designation headcount.',
                    'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                ];
            }

            $existingRecord = sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC);
            sqlsrv_free_stmt($checkStmt);

            if ($existingRecord) {
                $saveStmt = sqlsrv_query($sqlConn, "UPDATE DepartmentDesignationLocationHeadCount SET StandardHeadCount = ?, UpdatedOn = GETDATE() WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ? AND LocationId = ?", [ $row['StandardHeadCount'], $biomaxuserid, $row['DepartmentId'], $row['DesignationId'], $row['LocationId']]);

                if ($saveStmt === false) {
                    sqlsrv_rollback($sqlConn);

                    return [
                        'success' => false,
                        'message' => 'Failed to update designation headcount.',
                        'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                    ];
                }

                sqlsrv_free_stmt($saveStmt);
                $updatedRecords++;
            } else {
                $saveStmt = sqlsrv_query($sqlConn, "INSERT INTO DepartmentDesignationLocationHeadCount (DepartmentId, DesignationId, LocationId, StandardHeadCount, UserId) VALUES (?, ?, ?, ?, ?)", [ $row['DepartmentId'], $row['DesignationId'], $row['LocationId'], $row['StandardHeadCount'], $biomaxuserid]);

                if ($saveStmt === false) {
                    sqlsrv_rollback($sqlConn);

                    return [
                        'success' => false,
                        'message' => 'Failed to insert designation headcount.',
                        'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                    ];
                }

                sqlsrv_free_stmt($saveStmt);
                $insertedRecords++;
            }
        }

        $updatedDepartmentRecords = 0;
        $insertedDepartmentRecords = 0;

        foreach ($departmentHeadcountArray as $row) {
            $checkStmt = sqlsrv_query($sqlConn, "SELECT Id FROM DepartmentLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?", [$biomaxuserid, $row['DepartmentId'], $row['LocationId']]);

            if ($checkStmt === false) {
                sqlsrv_rollback($sqlConn);

                return [
                    'success' => false,
                    'message' => 'Failed to check department headcount.',
                    'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                ];
            }

            $existingRecord = sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC);
            sqlsrv_free_stmt($checkStmt);

            if ($existingRecord) {
                $saveStmt = sqlsrv_query($sqlConn, "UPDATE DepartmentLocationHeadCount SET StandardHeadCount = ?, UpdatedOn = GETDATE() WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?", [$row['StandardHeadCount'], $biomaxuserid, $row['DepartmentId'], $row['LocationId']]);

                if ($saveStmt === false) {
                    sqlsrv_rollback($sqlConn);

                    return [
                        'success' => false,
                        'message' => 'Failed to update department headcount.',
                        'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                    ];
                }

                sqlsrv_free_stmt($saveStmt);
                $updatedDepartmentRecords++;
            } else {
                $saveStmt = sqlsrv_query($sqlConn, "INSERT INTO DepartmentLocationHeadCount (DepartmentId, LocationId, StandardHeadCount, UserId) VALUES (?, ?, ?, ?)", [$row['DepartmentId'], $row['LocationId'], $row['StandardHeadCount'], $biomaxuserid]);

                if ($saveStmt === false) {
                    sqlsrv_rollback($sqlConn);

                    return [
                        'success' => false,
                        'message' => 'Failed to insert department headcount.',
                        'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                    ];
                }

                sqlsrv_free_stmt($saveStmt);
                $insertedDepartmentRecords++;
            }
        }
    }

    if (sqlsrv_commit($sqlConn) === false) {
        $errors = sqlsrv_errors(SQLSRV_ERR_ERRORS);
        sqlsrv_rollback($sqlConn);

        return [
            'success' => false,
            'message' => 'Failed to commit headcount synchronization.',
            'errors' => $errors
        ];
    }

    $damanPlantUserId = 37;

    $departmentIds = [];
    $locationIds = [];
    $headcountArray37 = [];
    $departmentHeadcountArray37 = [];

    $updatedRecords37 = 0;
    $insertedRecords37 = 0;
    $updatedDepartmentRecords37 = 0;
    $insertedDepartmentRecords37 = 0;

    $departmentStmt = sqlsrv_query($sqlConn, "SELECT DepartmentId FROM UserDepartments WHERE UserId = ?", [$damanPlantUserId]);

    if ($departmentStmt === false) {
        return [
            'success' => false,
            'message' => 'Failed to fetch Daman Plant departments.',
            'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
        ];
    }

    while ($row = sqlsrv_fetch_array($departmentStmt, SQLSRV_FETCH_ASSOC)) {
        $departmentIds[] = $row['DepartmentId'];
    }

    sqlsrv_free_stmt($departmentStmt);

    $locationStmt = sqlsrv_query($sqlConn, "SELECT LocationId FROM UserLocations WHERE UserId = ?", [$damanPlantUserId]);

    if ($locationStmt === false) {
        return [
            'success' => false,
            'message' => 'Failed to fetch Daman Plant locations.',
            'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
        ];
    }

    while ($row = sqlsrv_fetch_array($locationStmt, SQLSRV_FETCH_ASSOC)) {
        $locationIds[] = $row['LocationId'];
    }

    sqlsrv_free_stmt($locationStmt);

    if (count($departmentIds) > 0 && count($locationIds) > 0) {
        $departmentPlaceholders = implode(',', array_fill(0, count($departmentIds), '?'));
        $locationPlaceholders = implode(',', array_fill(0, count($locationIds), '?'));

        $params = array_merge(array_values($departmentIds), array_values($locationIds));

        $stmt37 = sqlsrv_query($sqlConn, "SELECT DepartmentId, DesignationId, LocationId, StandardHeadCount FROM DepartmentDesignationLocationHeadCount WHERE UserId NOT IN (16, 37) AND StandardHeadCount IS NOT NULL AND DepartmentId IN ($departmentPlaceholders) AND LocationId IN ($locationPlaceholders)", $params);

        if ($stmt37 === false) {
            return [
                'success' => false,
                'message' => 'Failed to fetch Daman Plant source headcount.',
                'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
            ];
        }

        while ($row = sqlsrv_fetch_array($stmt37, SQLSRV_FETCH_ASSOC)) {
            $key = $row['DepartmentId'] . '_' . $row['DesignationId'] . '_' . $row['LocationId'];

            if (!isset($headcountArray37[$key])) {
                $headcountArray37[$key] = [
                    'DepartmentId' => $row['DepartmentId'],
                    'DesignationId' => $row['DesignationId'],
                    'LocationId' => $row['LocationId'],
                    'StandardHeadCount' => 0
                ];
            }

            $headcountArray37[$key]['StandardHeadCount'] += (int)$row['StandardHeadCount'];
        }

        sqlsrv_free_stmt($stmt37);

        foreach ($headcountArray37 as $row) {
            $key = $row['DepartmentId'] . '_' . $row['LocationId'];

            if (!isset($departmentHeadcountArray37[$key])) {
                $departmentHeadcountArray37[$key] = [
                    'DepartmentId' => $row['DepartmentId'],
                    'LocationId' => $row['LocationId'],
                    'StandardHeadCount' => 0
                ];
            }

            $departmentHeadcountArray37[$key]['StandardHeadCount'] += $row['StandardHeadCount'];
        }

        if (sqlsrv_begin_transaction($sqlConn) === false) {
            return [
                'success' => false,
                'message' => 'Failed to start Daman Plant transaction.',
                'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
            ];
        }

        foreach ($headcountArray37 as $row) {
            $checkStmt = sqlsrv_query($sqlConn, "SELECT Id FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ? AND LocationId = ?", [$damanPlantUserId, $row['DepartmentId'], $row['DesignationId'], $row['LocationId']]);

            if ($checkStmt === false) {
                sqlsrv_rollback($sqlConn);

                return [
                    'success' => false,
                    'message' => 'Failed to check Daman Plant designation headcount.',
                    'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                ];
            }

            $existingRecord = sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC);
            sqlsrv_free_stmt($checkStmt);

            if ($existingRecord) {
                $saveStmt = sqlsrv_query($sqlConn, "UPDATE DepartmentDesignationLocationHeadCount SET StandardHeadCount = ?, UpdatedOn = GETDATE() WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ? AND LocationId = ?", [$row['StandardHeadCount'], $damanPlantUserId, $row['DepartmentId'], $row['DesignationId'], $row['LocationId']]);

                if ($saveStmt === false) {
                    sqlsrv_rollback($sqlConn);

                    return [
                        'success' => false,
                        'message' => 'Failed to update Daman Plant designation headcount.',
                        'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                    ];
                }

                sqlsrv_free_stmt($saveStmt);
                $updatedRecords37++;
            } else {
                $saveStmt = sqlsrv_query($sqlConn, "INSERT INTO DepartmentDesignationLocationHeadCount (DepartmentId, DesignationId, LocationId, StandardHeadCount, UserId) VALUES (?, ?, ?, ?, ?)", [$row['DepartmentId'], $row['DesignationId'], $row['LocationId'], $row['StandardHeadCount'], $damanPlantUserId]);

                if ($saveStmt === false) {
                    sqlsrv_rollback($sqlConn);

                    return [
                        'success' => false,
                        'message' => 'Failed to insert Daman Plant designation headcount.',
                        'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                    ];
                }

                sqlsrv_free_stmt($saveStmt);
                $insertedRecords37++;
            }
        }

        foreach ($departmentHeadcountArray37 as $row) {
            $checkStmt = sqlsrv_query($sqlConn, "SELECT Id FROM DepartmentLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?", [$damanPlantUserId, $row['DepartmentId'], $row['LocationId']]);

            if ($checkStmt === false) {
                sqlsrv_rollback($sqlConn);

                return [
                    'success' => false,
                    'message' => 'Failed to check Daman Plant department headcount.',
                    'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                ];
            }

            $existingRecord = sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC);
            sqlsrv_free_stmt($checkStmt);

            if ($existingRecord) {
                $saveStmt = sqlsrv_query($sqlConn, "UPDATE DepartmentLocationHeadCount SET StandardHeadCount = ?, UpdatedOn = GETDATE() WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?", [$row['StandardHeadCount'], $damanPlantUserId, $row['DepartmentId'], $row['LocationId']]);

                if ($saveStmt === false) {
                    sqlsrv_rollback($sqlConn);

                    return [
                        'success' => false,
                        'message' => 'Failed to update Daman Plant department headcount.',
                        'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                    ];
                }

                sqlsrv_free_stmt($saveStmt);
                $updatedDepartmentRecords37++;
            } else {
                $saveStmt = sqlsrv_query($sqlConn, "INSERT INTO DepartmentLocationHeadCount (DepartmentId, LocationId, StandardHeadCount, UserId) VALUES (?, ?, ?, ?)", [$row['DepartmentId'], $row['LocationId'], $row['StandardHeadCount'], $damanPlantUserId]);

                if ($saveStmt === false) {
                    sqlsrv_rollback($sqlConn);

                    return [
                        'success' => false,
                        'message' => 'Failed to insert Daman Plant department headcount.',
                        'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
                    ];
                }

                sqlsrv_free_stmt($saveStmt);
                $insertedDepartmentRecords37++;
            }
        }

        if (sqlsrv_commit($sqlConn) === false) {
            $errors = sqlsrv_errors(SQLSRV_ERR_ERRORS);
            sqlsrv_rollback($sqlConn);

            return [
                'success' => false,
                'message' => 'Failed to commit Daman Plant headcount synchronization.',
                'errors' => $errors
            ];
        }
    }

    return [
        'success' => true,
        'message' => 'Headcount synchronized successfully.',

        'biomaxUserId' => $biomaxuserid,

        'biomaxDesignationHeadcount' => [
            'totalGroups' => count($headcountArray),
            'updatedRecords' => $updatedRecords,
            'insertedRecords' => $insertedRecords
        ],

        'biomaxDepartmentHeadcount' => [
            'totalGroups' => count($departmentHeadcountArray),
            'updatedRecords' => $updatedDepartmentRecords,
            'insertedRecords' => $insertedDepartmentRecords
        ],

        'damanPlantUserId' => $damanPlantUserId,

        'damanPlantDesignationHeadcount' => [
            'totalGroups' => count($headcountArray37),
            'updatedRecords' => $updatedRecords37,
            'insertedRecords' => $insertedRecords37
        ],

        'damanPlantDepartmentHeadcount' => [
            'totalGroups' => count($departmentHeadcountArray37),
            'updatedRecords' => $updatedDepartmentRecords37,
            'insertedRecords' => $insertedDepartmentRecords37
        ]
    ];
}

function saveDesignationHeadcountGroup($sqlConn, $targetUserId, $deptId, $locationId, $items) {
    foreach ($items as $desigId => $hc) {
        $checkStmt = sqlsrv_query($sqlConn, "SELECT Id FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ? AND LocationId = ?", [$targetUserId, $deptId, $desigId, $locationId]);

        if ($checkStmt === false) {
            return [
                'success' => false,
                'message' => 'Failed to check designation STD HC.',
                'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
            ];
        }

        $existingRow = sqlsrv_fetch_array($checkStmt, SQLSRV_FETCH_ASSOC);

        if ($existingRow === false) {
            $errors = sqlsrv_errors(SQLSRV_ERR_ERRORS);
            sqlsrv_free_stmt($checkStmt);
            return [
                'success' => false,
                'message' => 'Failed to read designation STD HC.',
                'errors' => $errors
            ];
        }

        sqlsrv_free_stmt($checkStmt);

        // If value is null → delete the row (means "not set")
        if ($hc === null) {
            $saveStmt = sqlsrv_query($sqlConn, "DELETE FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ? AND LocationId = ?", [$targetUserId, $deptId, $desigId, $locationId]);
        } else {
            if ($existingRow) {
                $saveStmt = sqlsrv_query($sqlConn, "UPDATE DepartmentDesignationLocationHeadCount SET StandardHeadCount = ?, UpdatedOn = GETDATE() WHERE UserId = ? AND DepartmentId = ? AND DesignationId = ? AND LocationId = ?", [$hc, $targetUserId, $deptId, $desigId, $locationId]);
            } else {
                $saveStmt = sqlsrv_query($sqlConn, "INSERT INTO DepartmentDesignationLocationHeadCount (UserId, DepartmentId, DesignationId, LocationId, StandardHeadCount, CreatedOn) VALUES (?, ?, ?, ?, ?, GETDATE())", [$targetUserId, $deptId, $desigId, $locationId, $hc]);
            }
        }

        if ($saveStmt === false) {
            return [
                'success' => false,
                'message' => 'Failed to save designation STD HC.',
                'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
            ];
        }

        sqlsrv_free_stmt($saveStmt);
    }

    $totalStmt = sqlsrv_query($sqlConn, "SELECT SUM(StandardHeadCount) AS TotalHC FROM DepartmentDesignationLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?", [$targetUserId, $deptId, $locationId]);

    if ($totalStmt === false) {
        return [
            'success' => false,
            'message' => 'Failed to calculate department STD HC.',
            'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
        ];
    }

    $totalRow = sqlsrv_fetch_array($totalStmt, SQLSRV_FETCH_ASSOC);

    if ($totalRow === false) {
        $errors = sqlsrv_errors(SQLSRV_ERR_ERRORS);
        sqlsrv_free_stmt($totalStmt);
        return [
            'success' => false,
            'message' => 'Failed to read department STD HC total.',
            'errors' => $errors
        ];
    }

    sqlsrv_free_stmt($totalStmt);

    // Preserve null — do NOT force to 0
    $totalStdHC = null;
    if ($totalRow['TotalHC'] !== null) {
        $totalStdHC = intval($totalRow['TotalHC']);
    }

    $checkDeptStmt = sqlsrv_query($sqlConn, "SELECT Id FROM DepartmentLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?", [$targetUserId, $deptId, $locationId]);

    if ($checkDeptStmt === false) {
        return [
            'success' => false,
            'message' => 'Failed to check department STD HC.',
            'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
        ];
    }

    $existingDeptRow = sqlsrv_fetch_array($checkDeptStmt, SQLSRV_FETCH_ASSOC);

    if ($existingDeptRow === false) {
        $errors = sqlsrv_errors(SQLSRV_ERR_ERRORS);
        sqlsrv_free_stmt($checkDeptStmt);
        return [
            'success' => false,
            'message' => 'Failed to read department STD HC.',
            'errors' => $errors
        ];
    }

    sqlsrv_free_stmt($checkDeptStmt);

    // If total is null → delete the department row (means "not set")
    if ($totalStdHC === null) {
        $saveDeptStmt = sqlsrv_query($sqlConn, "DELETE FROM DepartmentLocationHeadCount WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?", [$targetUserId, $deptId, $locationId]);
    } else {
        if ($existingDeptRow) {
            $saveDeptStmt = sqlsrv_query($sqlConn, "UPDATE DepartmentLocationHeadCount SET StandardHeadCount = ?, UpdatedOn = GETDATE() WHERE UserId = ? AND DepartmentId = ? AND LocationId = ?", [$totalStdHC, $targetUserId, $deptId, $locationId]);
        } else {
            $saveDeptStmt = sqlsrv_query($sqlConn, "INSERT INTO DepartmentLocationHeadCount (UserId, DepartmentId, LocationId, StandardHeadCount, CreatedOn) VALUES (?, ?, ?, ?, GETDATE())", [$targetUserId, $deptId, $locationId, $totalStdHC]);
        }
    }

    if ($saveDeptStmt === false) {
        return [
            'success' => false,
            'message' => 'Failed to save department STD HC.',
            'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
        ];
    }

    sqlsrv_free_stmt($saveDeptStmt);

    return ['success' => true];
}

/**
 * Bulk Update designations STD Headcounts
 */
function handleBulkUpdateDesignationStdHC($input) {
    $items = isset($input['items']) ? $input['items'] : [];
    $sqlConn = getSQLServer();

    $loggedInUserId = intval($_SESSION['userId'] ?? 0);

    if ($loggedInUserId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        return;
    }

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            $targetUserId = $loggedInUserId;
        }
    } else {
        $targetUserId = $loggedInUserId;
    }

    if (in_array($targetUserId, [16, 37], true)) {
        echo json_encode([
            'success' => false,
            'message' => 'Master headcounts are calculated from subadmin headcounts and cannot be edited directly.'
        ]);
        return;
    }

    if (empty($items)) {
        echo json_encode(['success' => false, 'message' => 'No items to save']);
        return;
    }

    $groups = [];

    foreach ($items as $item) {
        $deptId = intval($item['dept_id']);
        $desigId = intval($item['designation_id']);
        $locationId = intval($item['location_id']);

        if ($locationId > 0) {
            $key = $deptId . '_' . $locationId;

            if (!isset($groups[$key])) {
                $groups[$key] = [
                    'deptId' => $deptId,
                    'locationId' => $locationId,
                    'items' => []
                ];
            }

            // Preserve null — do NOT convert to 0
            $rawHc = null;
            if (array_key_exists('std_hc', $item)) {
                $rawHc = $item['std_hc'];
            }

            if ($rawHc === null || $rawHc === '') {
                $groups[$key]['items'][$desigId] = null;
            } else {
                $groups[$key]['items'][$desigId] = intval($rawHc);
            }
        }
    }

    if (!sqlsrv_begin_transaction($sqlConn)) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to start headcount update transaction.',
            'errors' => sqlsrv_errors(SQLSRV_ERR_ERRORS)
        ]);
        return;
    }

    foreach ($groups as $group) {
        $result = saveDesignationHeadcountGroup(
            $sqlConn,
            $targetUserId,
            $group['deptId'],
            $group['locationId'],
            $group['items']
        );

        if (!$result['success']) {
            sqlsrv_rollback($sqlConn);
            echo json_encode($result);
            return;
        }
    }

    if (!sqlsrv_commit($sqlConn)) {
        $errors = sqlsrv_errors(SQLSRV_ERR_ERRORS);
        sqlsrv_rollback($sqlConn);

        echo json_encode([
            'success' => false,
            'message' => 'Failed to commit headcount update.',
            'errors' => $errors
        ]);
        return;
    }

    if (!empty($groups)) {
        $masterSyncResult = syncMasterUserHeadcount($sqlConn);

        if (!$masterSyncResult['success']) {
            echo json_encode([
                'success' => false,
                'message' => 'Subuser headcount saved, but master headcount synchronization failed.',
                'masterSyncResult' => $masterSyncResult
            ]);
            return;
        }
    }

    echo json_encode([
        'success' => true,
        'message' => 'Designation Standard Head Count saved successfully.',
        'masterSyncResult' => $masterSyncResult
    ]);
}

function resolveAttendanceStatusCode($detailedStatusCode, $isWeeklyOff) {
    $code = strtoupper(trim($detailedStatusCode ?? ''));
    $isWeeklyOff = intval($isWeeklyOff) === 1;

    switch ($code) {
        case 'P':
        case 'WOP':
            return $isWeeklyOff ? 'WOP' : 'P';

        case '½PLD':
        case 'L_CL':
        case '½PCL':
        case '½PLD(HO)':
        case '½PLD(WO)':
            return $isWeeklyOff ? 'WOHP' : 'HD';

        case 'WO':
            return 'WO';

        case 'A':
        case 'ALD':
        case 'WOA':
        default:
            return 'A';
    }
}


function isSinglePunchDay($rec) {
    if (!empty($rec['forceSP'])) {
        return true;
    }

    if (floatval($rec['present'] ?? 0) == 0 && floatval($rec['absent'] ?? 0) == 0 && intval($rec['wo'] ?? 0) == 1) {
        return false;
    }

    $hasInTime = !empty($rec['inTime']) && $rec['inTime'] !== '00:00' && $rec['inTime'] !== '00:00:00';
    $hasOutTime = !empty($rec['outTime']) && $rec['outTime'] !== '00:00' && $rec['outTime'] !== '00:00:00';

    if ($hasInTime && $hasOutTime) {
        return false;
    }

    $punchRecords = trim($rec['punchRecords'] ?? '');
    if (empty($punchRecords)) {
        return false;
    }

    $punchRecordsLower = strtolower($punchRecords);
    $inCount = substr_count($punchRecordsLower, '(in)');
    $outCount = substr_count($punchRecordsLower, '(out)');
    $totalPunches = $inCount + $outCount;

    if ($totalPunches !== 1) {
        return false; 
    }

    if ($inCount === 1) {
        preg_match('/(\d{2}:\d{2}:\d{2})\(in\)/i', $punchRecords, $matches);
    } else {
        preg_match('/(\d{2}:\d{2}:\d{2})\(out\)/i', $punchRecords, $matches);
    }

    return !empty($matches[1]);
}


function resolveDayStatus($rec) {
    if (isSinglePunchDay($rec)) {
        return 'SP';
    }

    return resolveAttendanceStatusCode($rec['code'], $rec['wo']);
}

/**
 * Same status rules as handleDashboardData's switch.
 * Returns the report codes: P, HD, WOP, WOHP, SP, A, WO
 */
function resolveDashboardStatusForReport($rec) {
    if (!empty($rec['forceSP'])) {
        return 'SP';
    }

    $code = normalizeStatusCode($rec['code'] ?? '');
    $isWeeklyOff = intval($rec['wo'] ?? 0) === 1;

    switch ($code) {
        case 'D.P':
        case 'P':
            return 'P';

        case '½PLD':
        case 'L_CL':
        case '½PCL':
        case '½PLD(HO)':
            return 'HD';

        case 'WO':
            return 'WO';

        case 'WOP':
            return $isWeeklyOff ? 'WOP' : 'P';

        case '½PLD(WO)':
            return $isWeeklyOff ? 'WOHP' : 'HD';

        default:         
            return 'A';
    }
}

/**
 * Generate Department Attendance Report
 */
function handleGetReport($input) {
    $month = intval($input['month']); $year = intval($input['year']);
    $fromDay = intval($input['day_from']); $toDay = intval($input['day_to']);
 
    $dayFrom = "$year-" . sprintf("%02d", $month) . "-" . sprintf("%02d", $fromDay);
    $dayTo = "$year-" . sprintf("%02d", $month) . "-" . sprintf("%02d", $toDay);
 
    $sqlConn = getSQLServer();
    $scope = resolveScope($sqlConn, $input);
 
    $loggedInUserId = intval($_SESSION['userId'] ?? 0);
 
    if ($loggedInUserId <= 0) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized'
        ]);
        return;
    }
 
    $targetUserId = intval($input['targetUserId'] ?? 0);
 
    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            $targetUserId = $loggedInUserId;
        }
    } else {
        $targetUserId = $loggedInUserId;
    }
 
    $shiftGroupShiftIdsMap = [];
    $shiftGroupNameMap = [];
    $stmtShiftGroupShifts = sqlsrv_query($sqlConn, "SELECT ShiftGroupId, ShiftGroupName, ShiftIds FROM ShiftGroups");
    if ($stmtShiftGroupShifts) {
        while ($r = sqlsrv_fetch_array($stmtShiftGroupShifts, SQLSRV_FETCH_ASSOC)) {
            $rawIds = $r['ShiftIds'] ?? '';
            $ids = array_filter(array_map('intval', explode(',', $rawIds)), function ($v) {
                return $v > 0;
            });
            $shiftGroupNameMap[intval($r['ShiftGroupId'])] = $r['ShiftGroupName'] ?? '';
            $shiftGroupShiftIdsMap[intval($r['ShiftGroupId'])] = array_values(array_unique($ids));
        }
    }
 
    $shiftDetailsMap = [];
    $stmtShiftDetails = sqlsrv_query($sqlConn,"SELECT ShiftId, ShiftName, BeginTime, EndTime FROM Shifts WITH (NOLOCK)");
 
    if ($stmtShiftDetails) {
        while ($r = sqlsrv_fetch_array($stmtShiftDetails, SQLSRV_FETCH_ASSOC)) {
            $beginRaw = $r['BeginTime'];
            $endRaw = $r['EndTime'];
 
            $shiftDetailsMap[(int)$r['ShiftId']] = [
                'begin' => $beginRaw ? (is_object($beginRaw) ? $beginRaw->format('H:i:s') : $beginRaw) : null,
                'end' => $endRaw ? (is_object($endRaw) ? $endRaw->format('H:i:s') : $endRaw) : null,
                'name' => $r['ShiftName'] ?? null,
            ];
        }
    }
 
    if (!empty($input['location_id']) && $input['location_id'] != '0') {
        $inputIds = explode(',', (string)$input['location_id']);
        $validIds = [];
        
        foreach ($inputIds as $id) {
            $id = intval(trim($id));
            if (in_array($id, $scope['locations'] ?? [])) {
                $validIds[] = $id;
            }
        }
        
        if (!empty($validIds)) {
            $locationList = implode(',', $validIds);
        } else {
            $locationList = '0';
        }
    } else {
        $locationList = !empty($scope['locations']) ? implode(',', array_map('intval', $scope['locations'])) : '0';
    }
 
    $companyList = !empty($scope['companies']) ? implode(',', array_map('intval', $scope['companies'])) : '0';
    $departmentList = !empty($scope['departments']) ? implode(',', array_map('intval', $scope['departments'])) : '0';
    
    AutoDepartmentDesignationMappings($sqlConn, $targetUserId, $locationList, $companyList, $departmentList);
 
    $totalStdMachines = '0.00';
 
    $sqlMachStd = "SELECT SUM(TotalMachines) as total FROM LocationMachineStdCount WITH (NOLOCK) WHERE UserId = ? AND LocationId IN ($locationList)";
 
    $stmtMachStd = sqlsrv_query($sqlConn, $sqlMachStd, [$targetUserId]);
 
    if ($stmtMachStd && $rowMS = sqlsrv_fetch_array($stmtMachStd, SQLSRV_FETCH_ASSOC)) {
        $totalStdMachines = number_format((float)($rowMS['total'] ?? 0), 2, '.', '');
    }
 
    $dailyMachMap = [];
 
    $sqlMachDaily = "SELECT MachineDate, SUM(RunningMachines) as total FROM LocationDailyMachineCount WITH (NOLOCK) WHERE UserId = ? AND LocationId IN ($locationList) AND MachineDate >= ? AND MachineDate <= ? GROUP BY MachineDate";
 
    $stmtMachDaily = sqlsrv_query($sqlConn, $sqlMachDaily, [$targetUserId, $dayFrom, $dayTo]);
 
    if ($stmtMachDaily) {
        while ($rowMD = sqlsrv_fetch_array($stmtMachDaily, SQLSRV_FETCH_ASSOC)) {
            $d = intval(date('j', strtotime($rowMD['MachineDate']->format('Y-m-d'))));
 
            $dailyMachMap[$d] = number_format((float)($rowMD['total'] ?? 0), 2, '.', '');
        }
    }
 
    // ---- Departments: Working employees (original query) + departments with STD headcount ----
 
    // 1) Departments that have Working employees in the selected locations
    $sqlD = "SELECT D.DepartmentId, D.DepartmentFName as DepartmentName, D.SortOrder FROM Departments D WITH (NOLOCK) INNER JOIN Employees E WITH (NOLOCK) ON D.DepartmentId = E.DepartmentId WHERE E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList) AND E.Status = 'Working' GROUP BY D.DepartmentId, D.DepartmentFName, D.SortOrder";
 
    $stmtD = sqlsrv_query($sqlConn, $sqlD);
 
    if (!$stmtD) {
        echo json_encode([
            'success' => false,
            'message' => 'Query failed (departments)',
            'errors' => sqlsrv_errors()
        ]);
        
        return;
    }
 
    $deptRows = [];
    while ($row = sqlsrv_fetch_array($stmtD, SQLSRV_FETCH_ASSOC)) {
        $deptRows[intval($row['DepartmentId'])] = $row;
    }
 
    // 2) Departments that have STD headcount set (separate simple query)
    $sqlHcDept = "SELECT D.DepartmentId, D.DepartmentFName as DepartmentName, D.SortOrder FROM Departments D WITH (NOLOCK) INNER JOIN DepartmentLocationHeadCount H WITH (NOLOCK) ON D.DepartmentId = H.DepartmentId WHERE H.UserId = ? AND H.LocationId IN ($locationList) AND H.DepartmentId IN ($departmentList) AND H.StandardHeadCount > 0 GROUP BY D.DepartmentId, D.DepartmentFName, D.SortOrder";
 
    $stmtHcDept = sqlsrv_query($sqlConn, $sqlHcDept, [$targetUserId]);
 
    if ($stmtHcDept) {
        while ($row = sqlsrv_fetch_array($stmtHcDept, SQLSRV_FETCH_ASSOC)) {
            $id = intval($row['DepartmentId']);
            if (!isset($deptRows[$id])) {      // add only if not already there
                $deptRows[$id] = $row;
            }
        }
    }
 
    // 3) Sort in PHP (same order as the old ORDER BY)
    $deptRows = array_values($deptRows);
    usort($deptRows, function ($a, $b) {
        $aEmpty = empty($a['SortOrder']) ? 1 : 0;
        $bEmpty = empty($b['SortOrder']) ? 1 : 0;
        if ($aEmpty != $bEmpty) return $aEmpty <=> $bEmpty;
        if ($a['SortOrder'] != $b['SortOrder']) return $a['SortOrder'] <=> $b['SortOrder'];
        return strcmp($a['DepartmentName'], $b['DepartmentName']);
    });
 
    $depts = [];
    $deptOrder = [];
    $deptSortOrder = [];
    foreach ($deptRows as $row) {
        $deptId = $row['DepartmentId'];
        $depts[$deptId] = $row['DepartmentName'];
        $deptSortOrder[$deptId] = $row['SortOrder'];
        $deptOrder[] = $deptId;
    }
 
    $hcMap = [];
 
    $sqlHc = "SELECT DepartmentId, SUM(StandardHeadCount) AS std_hc FROM DepartmentLocationHeadCount WITH (NOLOCK) WHERE UserId = ? AND LocationId IN ($locationList) AND DepartmentId IN ($departmentList) GROUP BY DepartmentId";
 
    $stmtHc = sqlsrv_query($sqlConn, $sqlHc, [$targetUserId]);
    
    if ($stmtHc) {
        while ($row = sqlsrv_fetch_array($stmtHc, SQLSRV_FETCH_ASSOC)) {
            $hcMap[$row['DepartmentId']] = intval($row['std_hc']);
        }
    }
 
    $desigHcMap = [];
 
    $sqlDesigHc = "SELECT DepartmentId, DesignationId, SUM(StandardHeadCount) AS std_hc FROM DepartmentDesignationLocationHeadCount WITH (NOLOCK) WHERE UserId = ? AND LocationId IN ($locationList) AND DepartmentId IN ($departmentList) GROUP BY DepartmentId, DesignationId";
 
    $stmtDesigHc = sqlsrv_query($sqlConn, $sqlDesigHc, [$targetUserId]);
    
    if ($stmtDesigHc) {
        while ($row = sqlsrv_fetch_array($stmtDesigHc, SQLSRV_FETCH_ASSOC)) {
            $desigHcMap[$row['DepartmentId']][$row['DesignationId']] = intval($row['std_hc']);
        }
    }
 
    $designationMaster = [];
    $stmtDesignationMaster = sqlsrv_query($sqlConn, "SELECT DesignationId, DesignationsName, SortOrder FROM Designations WITH (NOLOCK)");
 
    if ($stmtDesignationMaster) {
        while ($row = sqlsrv_fetch_array($stmtDesignationMaster, SQLSRV_FETCH_ASSOC)) {
            $designationMaster[(int)$row['DesignationId']] = [
                'name' => $row['DesignationsName'],
                'sortOrder' => (int)$row['SortOrder']
            ];
        }
    }
 
    $sqlDesig = "SELECT DDM.DepartmentId, DG.DesignationId, DG.DesignationsName, DG.SortOrder AS DesigSortOrder, DDM.ParentDesignationId FROM DepartmentDesignationMapping DDM WITH (NOLOCK) INNER JOIN Designations DG WITH (NOLOCK) ON DDM.DesignationId = DG.DesignationId WHERE DDM.IsActive = 1 AND DDM.UserId = ? AND DDM.DepartmentId IN ($departmentList) ORDER BY CASE WHEN DG.SortOrder IS NULL OR DG.SortOrder = 0 THEN 1 ELSE 0 END, DG.SortOrder ASC, DG.DesignationsName ASC";
 
    $stmtDesig = sqlsrv_query($sqlConn, $sqlDesig, [$targetUserId]);
 
    if (!$stmtDesig) {
        echo json_encode([
            'success' => false,
            'message' => 'Query failed (designations)',
            'errors' => sqlsrv_errors()
        ]);
 
        return;
    }
 
    
    $tempDesig = [];
 
    if ($stmtDesig) {
        while ($row = sqlsrv_fetch_array($stmtDesig, SQLSRV_FETCH_ASSOC)) {
            $deptId = intval($row['DepartmentId']);
            $designationId = intval($row['DesignationId']);
 
            if (!isset($tempDesig[$deptId][$designationId])) {
                $tempDesig[$deptId][$designationId] = [
                    'id' => $designationId,
                    'name' => $row['DesignationsName'],
                    'sortOrder' => intval($row['DesigSortOrder']),
                    'parentId' => $row['ParentDesignationId'] !== null ? intval($row['ParentDesignationId']) : null
                ];
            }
        }
    }
 
    $desigByDept = [];
    $reportingDesigMap = [];
 
    foreach ($tempDesig as $deptId => $designations) {
        $designationMap = $designations;
 
        foreach ($designationMap as $designationId => $d) {
            $currentId = $designationId;
            $visited = [];
 
            while (isset($designationMap[$currentId]) && $designationMap[$currentId]['parentId'] !== null) {
                if (isset($visited[$currentId])) {
                    break;
                }
 
                $visited[$currentId] = true;
                $currentId = $designationMap[$currentId]['parentId'];
            }
 
            $reportingDesigMap[$deptId][$designationId] = $currentId;
        }
 
        foreach ($designationMap as $d) {
            if ($d['parentId'] === null) {
                $d['parentName'] = null;
                $desigByDept[$deptId][] = $d;
            }
        }
 
        if (!empty($desigByDept[$deptId])) {
            usort($desigByDept[$deptId], function ($a, $b) {
                $aEmpty = empty($a['sortOrder']);
                $bEmpty = empty($b['sortOrder']);
 
                if ($aEmpty != $bEmpty) {
                    return $aEmpty ? 1 : -1;
                }
 
                if ($a['sortOrder'] != $b['sortOrder']) {
                    return $a['sortOrder'] <=> $b['sortOrder'];
                }
 
                return strcmp($a['name'], $b['name']);
            });
        }
    }
 
    $numDays = $toDay - $fromDay + 1;
 
    $summary = [
        'total_present' => array_fill($fromDay, $numDays, 0),
        'present' => array_fill($fromDay, $numDays, 0),
        'half_present' => array_fill($fromDay, $numDays, 0),
        'wo_present' => array_fill($fromDay, $numDays, 0),
        'wo_half_present' => array_fill($fromDay, $numDays, 0),
        'single_punch' => array_fill($fromDay, $numDays, 0),
        'weekly_off' => array_fill($fromDay, $numDays, 0),
        'total_absent' => array_fill($fromDay, $numDays, 0),
        'overtime_paid' => array_fill($fromDay, $numDays, 0),
        'weekly_off_ph' => array_fill($fromDay, $numDays, 0),
        'on_leave' => array_fill($fromDay, $numDays, 0),
        'new_joinee' => array_fill($fromDay, $numDays, 0),
        'left' => array_fill($fromDay, $numDays, 0),
        'recruited_hc' => array_fill($fromDay, $numDays, 0),
        'running_machines' => array_fill($fromDay, $numDays, 0),   
        'labor_per_machine' => array_fill($fromDay, $numDays, 0),  
    ];
 
    $employees = [];
    $empDateRows = [];
    $empMeta = [];
    $employeesByDeptDesig = [];
    $newJoineeEmployeesByDay = [];
    $leftEmployeesByDay = [];
 
    // Fetch Company and Location Maps
    $companyMap = [];
    $stmtCompany = sqlsrv_query($sqlConn, "SELECT CompanyId, CompanyFName FROM Companies WITH (NOLOCK)");
    if ($stmtCompany) {
        while ($row = sqlsrv_fetch_array($stmtCompany, SQLSRV_FETCH_ASSOC)) {
            $companyMap[(int)$row['CompanyId']] = $row['CompanyFName'];
        }
    }
 
    $locationMap = [];
    $stmtLocation = sqlsrv_query($sqlConn, "SELECT LocationId, LocationName FROM Locations WITH (NOLOCK) WHERE LocationId IN ($locationList)");
    if ($stmtLocation) {
        while ($row = sqlsrv_fetch_array($stmtLocation, SQLSRV_FETCH_ASSOC)) {
            $locationMap[(int)$row['LocationId']] = $row['LocationName'];
        }
    }
 
    $sqlMasterEmployees = "SELECT E.EmployeeId, E.EmployeeCode, E.EmployeeName, E.DepartmentId, E.Designation AS DesignationId, E.DOJ, E.DOR, E.Status, E.ShiftGroupId, E.CompanyId, E.Location FROM Employees E WITH (NOLOCK) WHERE E.RecordStatus = 1 AND E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList)";
 
    $empShiftGroupMap = [];
 
    $stmtMasterEmployees = sqlsrv_query($sqlConn, $sqlMasterEmployees);
 
    if ($stmtMasterEmployees) {
        while ($row = sqlsrv_fetch_array($stmtMasterEmployees, SQLSRV_FETCH_ASSOC)) {
            $empId = (string)$row['EmployeeId'];
            $deptId = intval($row['DepartmentId']);
            $desigId = intval($row['DesignationId']);
            $reportDesigId = $reportingDesigMap[$deptId][$desigId] ?? $desigId;
            $code = $row['EmployeeCode'];
            $name = $row['EmployeeName'];
            $status = $row['Status'];
            $doj = $row['DOJ'] ? $row['DOJ']->format('Y-m-d') : null;
            $dor = $row['DOR'] ? $row['DOR']->format('Y-m-d') : null;
 
            $empShiftGroupMap[$empId] = intval($row['ShiftGroupId']);
 
            // Resolve shift details for the employee
            $empCompanyId = intval($row['CompanyId']);
            $empLocationId = intval($row['Location']);
            $empShiftGroupId = intval($row['ShiftGroupId']);
            $empShiftIds = $shiftGroupShiftIdsMap[$empShiftGroupId] ?? [];
            $empShiftDetails = ['name' => null, 'start' => null, 'end' => null];
            if (!empty($empShiftIds)) {
                $firstShiftId = $empShiftIds[0];
                if (isset($shiftDetailsMap[$firstShiftId])) {
                    $empShiftDetails = [
                        'name' => $shiftDetailsMap[$firstShiftId]['name'] ?? null,
                        'start' => $shiftDetailsMap[$firstShiftId]['begin'] ?? null,
                        'end' => $shiftDetailsMap[$firstShiftId]['end'] ?? null
                    ];
                }
            }
 
            $employees[$empId] = [
                'employeeId' => $empId,
                'employeeCode' => $code,
                'employeeName' => $name,
                'departmentId' => $deptId,
                'designationId' => $desigId,
                'status' => $status,
                'doj' => $doj,
                'dor' => $dor
            ];
 
            $empDateRows[$empId] = [
                'deptId' => $deptId,
                'doj' => $doj,
                'dor' => $dor,
                'status' => $status
            ];
 
            $empMeta[$empId] = [
                'dept' => $deptId,
                'desig' => $desigId,
                'code' => $code,
                'name' => $name,
                'companyName' => $companyMap[$empCompanyId] ?? null,
                'locationName' => $locationMap[$empLocationId] ?? null,
                'designationName' => $designationMaster[$desigId]['name'] ?? null,
                'shift' => $empShiftDetails['name'],
                'shiftStartTime' => $empShiftDetails['start'],
                'shiftEndTime' => $empShiftDetails['end']
            ];
 
            if ($status == 'Working') {
                $employeesByDeptDesig[$deptId][$reportDesigId][] = [
                    'id' => $empId,
                    'code' => $code,
                    'name' => $name
                ];
            }
 
            if ($doj && $doj >= $dayFrom && $doj <= $dayTo) {
                $joinDay = intval(date('j', strtotime($doj)));
                if (isset($summary['new_joinee'][$joinDay])) {
                    $summary['new_joinee'][$joinDay]++;
                }
 
                $newJoineeEmployeesByDay[$joinDay][] = [
                    'employeeId' => $empId,
                    'employeeCode' => $code,
                    'employeeName' => $name,
                    'departmentId' => $deptId,
                    'departmentName' => $depts[$deptId] ?? null,
                    'designationId' => $desigId,
                    'companyName' => $empMeta[$empId]['companyName'],
                    'locationName' => $empMeta[$empId]['locationName'],
                    'designationName' => $empMeta[$empId]['designationName'],
                    'shift' => $empMeta[$empId]['shift'],
                    'shiftStartTime' => $empMeta[$empId]['shiftStartTime'],
                    'shiftEndTime' => $empMeta[$empId]['shiftEndTime'],
                    'inTime' => null,
                    'outTime' => null,
                    'status' => 'New Joinee',
                    'detailStatus' => null
                ];
            }
 
            if ($status == 'Resigned' && $dor && $dor >= $dayFrom && $dor <= $dayTo) {
                $leaveDay = intval(date('j', strtotime($dor)));
                if (isset($summary['left'][$leaveDay])) {
                    $summary['left'][$leaveDay]++;
                }
 
                $leftEmployeesByDay[$leaveDay][] = [
                    'employeeId' => $empId,
                    'employeeCode' => $code,
                    'employeeName' => $name,
                    'departmentId' => $deptId,
                    'departmentName' => $depts[$deptId] ?? null,
                    'designationId' => $desigId,
                    'companyName' => $empMeta[$empId]['companyName'],
                    'locationName' => $empMeta[$empId]['locationName'],
                    'designationName' => $empMeta[$empId]['designationName'],
                    'shift' => $empMeta[$empId]['shift'],
                    'shiftStartTime' => $empMeta[$empId]['shiftStartTime'],
                    'shiftEndTime' => $empMeta[$empId]['shiftEndTime'],
                    'inTime' => null,
                    'outTime' => null,
                    'status' => 'Resigned',
                    'detailStatus' => null
                ];
            }
        }
    }
 
    foreach ($employeesByDeptDesig as $deptId => $designationEmployees) {
        $existingIds = [];
 
        if (isset($desigByDept[$deptId])) {
            foreach ($desigByDept[$deptId] as $d) {
                $existingIds[$d['id']] = true;
            }
        }
 
        foreach ($designationEmployees as $designationId => $emps) {
            if (isset($existingIds[$designationId])) {
                continue;
            }
            if (!isset($designationMaster[$designationId])) {
                continue;
            }
 
            $desigByDept[$deptId][] = [
                'id' => $designationId,
                'name' => $designationMaster[$designationId]['name'],
                'sortOrder' => $designationMaster[$designationId]['sortOrder'],
                'parentId' => null,
                'parentName' => null
            ];
 
            $existingIds[$designationId] = true;
        }
 
        $groupSortOrder = [];
        foreach ($desigByDept[$deptId] as $d) {
            if ($d['parentId'] === null) {
                $groupSortOrder[$d['id']] = $d['sortOrder'];
            }
        }
 
        usort($desigByDept[$deptId], function ($a, $b) use ($groupSortOrder) {
            $aGroupId = $a['parentId'] ?? $a['id'];
            $bGroupId = $b['parentId'] ?? $b['id'];
 
            $aGroupSort = $groupSortOrder[$aGroupId] ?? null;
            $bGroupSort = $groupSortOrder[$bGroupId] ?? null;
 
            $aGroupEmpty = empty($aGroupSort);
            $bGroupEmpty = empty($bGroupSort);
            if ($aGroupEmpty != $bGroupEmpty) {
                return $aGroupEmpty ? 1 : -1;
            }
            if ($aGroupSort != $bGroupSort) {
                return $aGroupSort <=> $bGroupSort;
            }
 
            $aIsChild = $a['parentId'] !== null ? 1 : 0;
            $bIsChild = $b['parentId'] !== null ? 1 : 0;
            if ($aIsChild != $bIsChild) {
                return $aIsChild <=> $bIsChild;
            }
 
            $aEmpty = empty($a['sortOrder']);
            $bEmpty = empty($b['sortOrder']);
            if ($aEmpty != $bEmpty) {
                return $aEmpty ? 1 : -1;
            }
            if ($a['sortOrder'] != $b['sortOrder']) {
                return $a['sortOrder'] <=> $b['sortOrder'];
            }
            return strcmp($a['name'], $b['name']);
        });
    }
 
    $attendanceEmpSet = [];
    foreach ($empDateRows as $eid => $e) {
        if (empty($e['doj']) || $e['doj'] === '1900-01-01') {
            continue;
        }
        if ($e['doj'] > $dayTo) {
            continue;
        }

        $ok = ($e['status'] === 'Working' && (empty($e['dor']) || $e['dor'] >= $dayTo)) || ($e['status'] === 'Resigned' && !empty($e['dor']) && $e['dor'] > $dayTo);

        if ($ok) $attendanceEmpSet[$eid] = true;
    }

    $tableName = "AttendanceLogs_{$month}_{$year}";
    $tableExists = false;
    $checkTable = sqlsrv_query($sqlConn, "SELECT 1 FROM sys.tables WHERE name = ?", array($tableName));
    if ($checkTable && sqlsrv_fetch_array($checkTable)) {
        $tableExists = true;
    } else {
        $tableName = "AttendanceLogs_" . sprintf("%02d", $month) . "_{$year}";
        $checkTable = sqlsrv_query($sqlConn, "SELECT 1 FROM sys.tables WHERE name = ?", array($tableName));
        if ($checkTable && sqlsrv_fetch_array($checkTable)) $tableExists = true;
    }
 
    // DeviceLogs fetch for single-punch fallback (+1 day buffer for overnight/flexi shifts)
    $deviceFrom = (new DateTime($dayFrom))->modify('-1 day')->format('Y-m-d');
    $deviceTo = (new DateTime($dayTo))->modify('+1 day')->format('Y-m-d');
 
    $deviceEmployeeStats = [];
 
    $devCurDate = new DateTime(date('Y-m-01', strtotime($deviceFrom)));
    $devEndDate = new DateTime(date('Y-m-01', strtotime($deviceTo)));
 
    while ($devCurDate <= $devEndDate) {
        $dm = (int)$devCurDate->format('n');
        $dy = (int)$devCurDate->format('Y');
 
        $devTable = "DeviceLogs_{$dm}_{$dy}";
        $devTableExists = false;
        $checkDevTable = sqlsrv_query($sqlConn, "SELECT 1 FROM sys.tables WHERE name = ?", array($devTable));
        if ($checkDevTable && sqlsrv_fetch_array($checkDevTable)) {
            $devTableExists = true;
        } else {
            $devTable = "DeviceLogs_" . sprintf("%02d", $dm) . "_{$dy}";
            $checkDevTable = sqlsrv_query($sqlConn, "SELECT 1 FROM sys.tables WHERE name = ?", array($devTable));
            if ($checkDevTable && sqlsrv_fetch_array($checkDevTable)) $devTableExists = true;
        }
 
        if ($devTableExists) {
            $sqlDevRaw = "SELECT D.AttDirection, D.LogDate, E.EmployeeId FROM $devTable D WITH (NOLOCK) INNER JOIN Employees E WITH (NOLOCK) ON CAST(D.UserId AS VARCHAR(50)) = CAST(E.EmployeeCodeInDevice AS VARCHAR(50)) WHERE E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList) AND D.LogDate >= '$deviceFrom' AND D.LogDate <= '$deviceTo 23:59:59' AND (E.Status = 'Working' OR (E.Status = 'Resigned' AND E.DOR > '$dayTo')) AND E.RecordStatus = 1";
 
            $stmtDevRaw = sqlsrv_query($sqlConn, $sqlDevRaw);
 
            if ($stmtDevRaw) {
                while ($row = sqlsrv_fetch_array($stmtDevRaw, SQLSRV_FETCH_ASSOC)) {
                    $empId = (string)$row['EmployeeId'];
                    $rowDateStr = $row['LogDate']->format('Y-m-d');
                    $key = $empId . '_' . $rowDateStr;
 
                    if (!isset($deviceEmployeeStats[$key])) {
                        $deviceEmployeeStats[$key] = ['punches' => []];
                    }
 
                    $deviceEmployeeStats[$key]['punches'][] = [
                        'dateTime'  => clone $row['LogDate'],
                        'direction' => strtoupper(trim($row['AttDirection'])),
                    ];
                }
            }
        }
 
        $devCurDate->modify('+1 month');
    }
 
    $liveData = [];
    $liveDataByDesig = [];
    $empDayStatus = [];
    if ($tableExists) {
        $sqlEmpDayStatus = "SELECT A.EmployeeId, DAY(A.AttendanceDate) as AttDay, A.DetailedStatusCode, A.WeeklyOff, A.InTime, A.OutTime, A.ReportPunchRecords, A.Present, A.Absent, A.OverTime, A.IsOnLeave, A.InDeviceId, A.OutDeviceId, A.ShiftId, A.Status, A.DetailedStatus FROM $tableName A WITH (NOLOCK) JOIN Employees E WITH (NOLOCK) ON A.EmployeeId = E.EmployeeId WHERE A.AttendanceDate >= '$dayFrom' AND A.AttendanceDate <= '$dayTo 23:59:59' AND E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND (E.Status = 'Working' OR (E.Status = 'Resigned' AND E.DOR > '$dayTo'))";
 
        $stmtEmpDayStatus = sqlsrv_query($sqlConn, $sqlEmpDayStatus);
        if ($stmtEmpDayStatus) {
            while ($row = sqlsrv_fetch_array($stmtEmpDayStatus, SQLSRV_FETCH_ASSOC)) {
                $empDayStatus[(string)$row['EmployeeId']][$row['AttDay']] = [
                    'code' => strtoupper(trim($row['DetailedStatusCode'] ?? '')),
                    'wo' => intval($row['WeeklyOff']),
                    'inTime' => $row['InTime'] ? (is_object($row['InTime']) ? $row['InTime']->format('H:i:s') : $row['InTime']) : null,
                    'outTime' => $row['OutTime'] ? (is_object($row['OutTime']) ? $row['OutTime']->format('H:i:s') : $row['OutTime']) : null,
                    'punchRecords' => trim($row['ReportPunchRecords'] ?? ''),
                    'present' => floatval($row['Present'] ?? 0), 
                    'absent' => floatval($row['Absent'] ?? 0),
                    'ot' => floatval($row['OverTime'] ?? 0),
                    'onLeave' => intval($row['IsOnLeave'] ?? 0),
                    'inDeviceId' => $row['InDeviceId'] ?? null,      
                    'outDeviceId' => $row['OutDeviceId'] ?? null,    
                    'shiftId' => $row['ShiftId'] !== null ? intval($row['ShiftId']) : null,
                    'status' => $row['Status'] ?? null,
                    'detailedStatus' => $row['DetailedStatus'] ?? null,
                ];
            }
        }
    }
 
    // Device-log fallback: rescue true absences (Gate 1: not already single-punch, Gate 2: code === 'A')
    foreach ($empDayStatus as $empId => &$days) {
        if (!isset($attendanceEmpSet[$empId])) {
            continue;
        }

        foreach ($days as $day => &$rec) {

            // ---- Step 1: single punch from the attendance row ----
            $present = (float)($rec['present'] ?? 0);
            $absent  = (float)($rec['absent'] ?? 0);
            $skipWeeklyOffRow = ($present == 0 && $absent == 0 && (int)($rec['wo'] ?? 0) === 1);

            if (!$skipWeeklyOffRow) {
                $hasIn  = !empty($rec['inTime'])  && $rec['inTime']  !== '00:00' && $rec['inTime']  !== '00:00:00';
                $hasOut = !empty($rec['outTime']) && $rec['outTime'] !== '00:00' && $rec['outTime'] !== '00:00:00';

                if (!($hasIn && $hasOut)) {
                    $pr = strtolower(trim($rec['punchRecords'] ?? ''));
                    if ($pr !== '') {
                        $inCnt  = substr_count($pr, '(in)');
                        $outCnt = substr_count($pr, '(out)');

                        if ($inCnt + $outCnt === 1) {
                            $matched = ($inCnt === 1)
                                ? preg_match('/(\d{2}:\d{2}:\d{2})\(in\)/i', $pr)
                                : preg_match('/(\d{2}:\d{2}:\d{2})\(out\)/i', $pr);
                            if ($matched) {
                                $rec['forceSP'] = true;
                                continue;
                            }
                        }
                    }
                }
            }

            // ---- Step 2: device-log fallback for absent codes ----
            $code = normalizeStatusCode($rec['code'] ?? '');
            if (!in_array($code, ['A', 'ALD', 'WOA'], true)) {
                continue;
            }

            $shiftGroupId = $empShiftGroupMap[$empId] ?? null;
            $shiftIds = $shiftGroupId !== null ? ($shiftGroupShiftIdsMap[$shiftGroupId] ?? []) : [];
            if (empty($shiftIds)) {
                continue;
            }

            $attendanceDate = "$year-" . sprintf("%02d", $month) . "-" . sprintf("%02d", $day);
            $nextDate = date('Y-m-d', strtotime($attendanceDate . ' +1 day'));

            $currentKey = $empId . '_' . $attendanceDate;
            $nextKey = $empId . '_' . $nextDate;

            $employeePunches = [];
            if (isset($deviceEmployeeStats[$currentKey]['punches'])) {
                $employeePunches = array_merge($employeePunches, $deviceEmployeeStats[$currentKey]['punches']);
            }
            if (isset($deviceEmployeeStats[$nextKey]['punches'])) {
                $employeePunches = array_merge($employeePunches, $deviceEmployeeStats[$nextKey]['punches']);
            }

            if (empty($employeePunches)) {
                continue;
            }

            usort($employeePunches, function ($a, $b) {
                return $a['dateTime'] <=> $b['dateTime'];
            });

            $match = findNearShiftPunch($employeePunches, $empId, $attendanceDate, $shiftIds, $shiftDetailsMap);

            if ($match) {
                $rec['forceSP'] = true;
            }
        }
        unset($rec);
    }
    unset($days);
 
    $statusCountsByDept = [];
    $statusEmployeesByDay = [];
    $otEmployeesByDay = [];
    $leaveEmployeesByDay = [];
 
    $statusKeyMap = [
        'P' => 'present',
        'HD' => 'half_present',
        'WOP' => 'wo_present',
        'WOHP' => 'wo_half_present',
        'SP' => 'single_punch',
        'A' => 'absent',
        'WO' => 'weekly_off'
    ];
 
    foreach ($empDayStatus as $empId => $days) {
        if (!isset($empMeta[$empId])) {
            continue;
        }
        if (!isset($attendanceEmpSet[$empId])) {
            continue;
        }

        $deptId = $empMeta[$empId]['dept'];
        $desigId = $empMeta[$empId]['desig'];
        $eDoj = $empDateRows[$empId]['doj'];
        $eDor = $empDateRows[$empId]['dor'];
 
        foreach ($days as $day => $rec) {
            $dayStr = "$year-" . sprintf('%02d', $month) . "-" . sprintf('%02d', $day);
            if ($eDoj > $dayStr) {
                continue;
            }                      
            if (!empty($eDor) && $eDor < $dayStr) {
                continue;
            }     

            $status = resolveDashboardStatusForReport($rec);      
            $attendanceShiftId = $rec['shiftId'] ?? null;
            $attendanceShift = $attendanceShiftId !== null ? ($shiftDetailsMap[$attendanceShiftId] ?? null) : null;
 
            if (!isset($liveData[$deptId][$day])) {
                $liveData[$deptId][$day] = [
                    'present' => 0, 
                    'ot' => 0, 
                    'wo' => 0, 
                    'leave' => 0
                ];
            }
            if (floatval($rec['present'] ?? 0) == 1) {
                $liveData[$deptId][$day]['present']++;
                if (!isset($liveDataByDesig[$deptId][$desigId][$day])) {
                    $liveDataByDesig[$deptId][$desigId][$day] = 0;
                }
                $liveDataByDesig[$deptId][$desigId][$day]++;
            }
            if (floatval($rec['ot'] ?? 0) > 0) {
                $liveData[$deptId][$day]['ot']++;
            }
            if (intval($rec['wo'] ?? 0) === 1) {
                $liveData[$deptId][$day]['wo']++;
            }
            if (intval($rec['onLeave'] ?? 0) === 1) {
                $liveData[$deptId][$day]['leave']++;
            }
 
            if (!isset($statusCountsByDept[$deptId][$day])) {
                $statusCountsByDept[$deptId][$day] = [
                    'present' => 0, 
                    'half_present' => 0, 
                    'wo_present' => 0,
                    'wo_half_present' => 0, 
                    'single_punch' => 0,
                    'absent' => 0, 
                    'weekly_off' => 0
                ];
            }
 
            if (isset($statusKeyMap[$status])) {
                $key = $statusKeyMap[$status];
                $statusCountsByDept[$deptId][$day][$key]++;
 
                if (!isset($statusEmployeesByDay[$day][$key])) {
                    $statusEmployeesByDay[$day][$key] = [];
                }
 
                $statusEmployeesByDay[$day][$key][] = [
                    'employeeId' => $empId,
                    'employeeCode' => $empMeta[$empId]['code'],
                    'employeeName' => $empMeta[$empId]['name'],
                    'departmentId' => $deptId,
                    'departmentName' => $depts[$deptId] ?? null,
                    'designationId' => $desigId,
                    'companyName' => $empMeta[$empId]['companyName'] ?? null,
                    'locationName' => $empMeta[$empId]['locationName'] ?? null,
                    'designationName' => $empMeta[$empId]['designationName'] ?? null,
                    'shiftId' => $attendanceShiftId,
                    'shift' => $attendanceShift['name'] ?? null,
                    'shiftStartTime' => $attendanceShift['begin'] ?? null,
                    'shiftEndTime' => $attendanceShift['end'] ?? null,
                    'inTime' => $rec['inTime'] ?? null,
                    'outTime' => $rec['outTime'] ?? null,
                    'status' => $rec['status'] ?? null,
                    'detailStatus' => $rec['detailedStatus'] ?? null
                ];
            }
 
            $empRecord = [
                'employeeId' => $empId,
                'employeeCode' => $empMeta[$empId]['code'],
                'employeeName' => $empMeta[$empId]['name'],
                'departmentId' => $deptId,
                'departmentName' => $depts[$deptId] ?? null,
                'designationId' => $desigId,
                'companyName' => $empMeta[$empId]['companyName'] ?? null,
                'locationName' => $empMeta[$empId]['locationName'] ?? null,
                'designationName' => $empMeta[$empId]['designationName'] ?? null,
                'shiftId' => $attendanceShiftId,
                'shift' => $attendanceShift['name'] ?? null,
                'shiftStartTime' => $attendanceShift['begin'] ?? null,
                'shiftEndTime' => $attendanceShift['end'] ?? null,
                'inTime' => $rec['inTime'] ?? null,
                'outTime' => $rec['outTime'] ?? null,
                'status' => $status,
                'detailStatus' => $rec['code'] ?? null
            ];
            
            if (floatval($rec['ot'] ?? 0) > 0) {
                if (!isset($otEmployeesByDay[$day])) $otEmployeesByDay[$day] = [];
                $otEmployeesByDay[$day][] = $empRecord;
            }
 
            if (intval($rec['onLeave'] ?? 0) === 1) {
                if (!isset($leaveEmployeesByDay[$day])) $leaveEmployeesByDay[$day] = [];
                $leaveEmployeesByDay[$day][] = $empRecord;
            }
        }
    }

    if (canViewOvertimeData($loggedInUserId)) {
        $overtimeQueryFailed = false;
        $overtimeRows = fetchOvertimeAttendanceRows(
            $sqlConn,
            $dayFrom,
            $dayTo,
            $locationList,
            $companyList,
            $departmentList,
            $overtimeQueryFailed
        );

        if ($overtimeQueryFailed) {
            echo json_encode([
                'success' => false,
                'message' => 'Failed to load overtime attendance records'
            ]);
            return;
        }

        $otEmployeesByDay = [];

        foreach ($overtimeRows as $row) {
            if (!isConfirmedOvertimeDateMatch($row)) {
                continue;
            }

            $attendanceDate = $row['attendanceDate'] instanceof DateTimeInterface
                ? $row['attendanceDate']->format('Y-m-d')
                : (string)$row['attendanceDate'];
            $day = (int)substr($attendanceDate, 8, 2);

            if ($day < $fromDay || $day > $toDay) {
                continue;
            }

            $employeeId = (string)$row['EmployeeId'];
            $departmentId = (int)$row['DepartmentId'];
            $designationId = (int)$row['EmpDesignationId'];
            $locationId = (int)$row['LocationId'];
            $shiftId = (int)$row['ShiftId'];
            $shift = $shiftDetailsMap[$shiftId] ?? [];
            $newInTime = $row['NewAttendanceLogInTime'];
            $newOutTime = $row['NewAttendanceLogOutTime'];

            $otEmployeesByDay[$day][] = [
                'employeeId' => $employeeId,
                'employeeCode' => $row['EmployeeCode'] ?? '',
                'employeeName' => $row['name'] ?? '',
                'departmentId' => $departmentId,
                'departmentName' => $depts[$departmentId] ?? null,
                'designationId' => $designationId,
                'designationName' => $designationMaster[$designationId]['name'] ?? null,
                'companyName' => $companyMap[(int)$row['CompanyId']] ?? null,
                'locationName' => $locationMap[$locationId] ?? null,
                'shift' => $shift['name'] ?? null,
                'shiftStartTime' => $shift['begin'] ?? null,
                'shiftEndTime' => $shift['end'] ?? null,
                'inTime' => $newInTime instanceof DateTimeInterface ? $newInTime->format('H:i:s') : $newInTime,
                'outTime' => $newOutTime instanceof DateTimeInterface ? $newOutTime->format('H:i:s') : $newOutTime,
                'status' => 'Over-Time Paid',
                'detailStatus' => 'Overtime (Date Match)'
            ];
        }
    }

    // Days with no attendance row = Absent (same as handleDashboardData)
    $isCurrentMonth = ($month == date('n') && $year == date('Y'));
    $todayDay = (int)date('j');

    for ($d = $fromDay; $d <= $toDay; $d++) {
        if ($isCurrentMonth && $d > $todayDay) continue;

        $dateStr = "$year-" . sprintf('%02d', $month) . "-" . sprintf('%02d', $d);

        foreach ($attendanceEmpSet as $empId => $_) {
            if (!isset($empMeta[$empId])) continue;
            $e = $empDateRows[$empId];

            if ($e['doj'] > $dateStr) continue;
            if (!empty($e['dor']) && $e['dor'] < $dateStr) continue;

            if (isset($empDayStatus[$empId][$d])) continue;   // has a row, already counted

            $deptId = $e['deptId'];
            if (!isset($statusCountsByDept[$deptId][$d])) {
                $statusCountsByDept[$deptId][$d] = [
                    'present' => 0, 'half_present' => 0, 'wo_present' => 0,
                    'wo_half_present' => 0, 'single_punch' => 0,
                    'absent' => 0, 'weekly_off' => 0
                ];
            }
            $statusCountsByDept[$deptId][$d]['absent']++;
        }
    }
 
    $departments = [];
    $deptHeadcountByDay = [];
    
    for ($d = $fromDay; $d <= $toDay; $d++) {
        $dateStr = "$year-" . sprintf('%02d', $month) . "-" . sprintf('%02d', $d);
        $deptActiveToday = [];
        foreach ($empDateRows as $emp) {
            if (!$emp['doj'] || $emp['doj'] > $dateStr) continue;
           $wasActive = ($emp['status'] === 'Working' && (!$emp['dor'] || $emp['dor'] >= $dateStr)) || ($emp['status'] === 'Resigned' && $emp['dor'] && $emp['dor'] >= $dateStr);
            if ($wasActive) {
                $deptActiveToday[$emp['deptId']] = true;
                $deptHeadcountByDay[$emp['deptId']][$d] = ($deptHeadcountByDay[$emp['deptId']][$d] ?? 0) + 1;
            }
        }
 
        $daySum = 0;
        foreach ($deptHeadcountByDay as $deptId => $days) {
            $daySum += $days[$d] ?? 0;
        }
 
        $summary['recruited_hc'][$d] = $daySum;
    }
 
    $allIds = $deptOrder;
    foreach (array_keys($liveData) as $id) {
        if (!in_array($id, $allIds)) $allIds[] = $id;
    }
 
    foreach (array_keys($statusCountsByDept) as $id) {
        if (!in_array($id, $allIds)) $allIds[] = $id;
    }
    
    $reportingDesigHcMap = [];
    foreach ($desigHcMap as $deptId => $designationHcs) {
        foreach ($designationHcs as $desigId => $hc) {
            $reportDesigId = $reportingDesigMap[$deptId][$desigId] ?? $desigId;
            if (!isset($reportingDesigHcMap[$deptId][$reportDesigId])) {
                $reportingDesigHcMap[$deptId][$reportDesigId] = 0;
            }
            $reportingDesigHcMap[$deptId][$reportDesigId] += intval($hc);
        }
    }
 
    // ---- Department Group mapping (active groups of the target user only) ----
    $deptGroupMap = [];
 
    $sqlGroupMap = "SELECT m.DepartmentId, g.GroupId, g.GroupName, g.SortOrder FROM DepartmentGroupMapping m WITH (NOLOCK) INNER JOIN DepartmentGroups g WITH (NOLOCK) ON g.GroupId = m.GroupId WHERE g.UserId = ? AND g.Status = 1 AND m.Status = 1 AND m.DepartmentId IN ($departmentList) ORDER BY g.SortOrder ASC, g.GroupId ASC";
 
    $stmtGroupMap = sqlsrv_query($sqlConn, $sqlGroupMap, [$targetUserId]);
 
    if ($stmtGroupMap) {
        while ($row = sqlsrv_fetch_array($stmtGroupMap, SQLSRV_FETCH_ASSOC)) {
            $gDeptId = intval($row['DepartmentId']);
 
            // A department belongs to only one active group, but keep the first match to be safe
            if (!isset($deptGroupMap[$gDeptId])) {
                $deptGroupMap[$gDeptId] = [
                    'groupId' => intval($row['GroupId']),
                    'groupName' => $row['GroupName'],
                    'groupSortOrder' => intval($row['SortOrder'])
                ];
            }
        }
    }
    
    foreach ($allIds as $id) {
        $stdHc = isset($hcMap[$id]) ? intval($hcMap[$id]) : 0;
        $name = isset($depts[$id]) ? $depts[$id] : "Dept $id";
        $days = []; $deptSum = 0;
        for ($d = $fromDay; $d <= $toDay; $d++) {
            if ($d > date('j') && $month == date('n') && $year == date('Y')) {
                $days[$d] = null;
            } else {
                $sc = $statusCountsByDept[$id][$d] ?? [
                    'present'=>0,
                    'half_present'=>0,
                    'wo_present'=>0,
                    'wo_half_present'=>0,
                    'single_punch'=>0,
                    'absent'=>0,
                    'weekly_off'=>0
                ];
 
                $days[$d] = $sc['present'] + $sc['half_present'] + $sc['wo_present'] + $sc['wo_half_present'] + $sc['single_punch'];
                $deptSum += $days[$d];
 
                $summary['present'][$d] += $sc['present'];
                $summary['half_present'][$d] += $sc['half_present'];
                $summary['wo_present'][$d] += $sc['wo_present'];
                $summary['wo_half_present'][$d] += $sc['wo_half_present'];
                $summary['single_punch'][$d] += $sc['single_punch'];
                $summary['weekly_off'][$d] += $sc['weekly_off'];
                $summary['total_absent'][$d] += $sc['absent'];
 
                $summary['total_present'][$d] += $sc['present'] + $sc['half_present'] + $sc['wo_present'] + $sc['wo_half_present'] + $sc['single_punch'];
 
                if (isset($liveData[$id][$d])) {
                    $summary['weekly_off_ph'][$d] += intval($liveData[$id][$d]['wo']);
                }
            }
        }
 
        $deptSummary = [
            'total_present' => array_fill($fromDay, $numDays, 0),
            'total_half_present' => array_fill($fromDay, $numDays, 0),
            'total_wo_present' => array_fill($fromDay, $numDays, 0),
            'total_wo_half_present' => array_fill($fromDay, $numDays, 0),
            'total_single_punch' => array_fill($fromDay, $numDays, 0),
            'total_absent' => array_fill($fromDay, $numDays, 0),
            'total_weekly_off' => array_fill($fromDay, $numDays, 0),
        ];
 
        $designations = [];
        if (isset($desigByDept[$id])) {
            foreach ($desigByDept[$id] as $desig) {
                $desigId = $desig['id'];
                $desigStdHc = intval($reportingDesigHcMap[$id][$desigId] ?? 0);
                $employeeCount = count($employeesByDeptDesig[$id][$desigId] ?? []);
                
                if ($desigStdHc <= 0 && $employeeCount == 0) {
                    continue;
                }
 
                $desigSummary = [
                    'total_employees' => $employeeCount,
                    'total_present' => array_fill($fromDay, $numDays, 0),
                    'total_half_present' => array_fill($fromDay, $numDays, 0),
                    'total_wo_present' => array_fill($fromDay, $numDays, 0),
                    'total_wo_half_present' => array_fill($fromDay, $numDays, 0),
                    'total_single_punch' => array_fill($fromDay, $numDays, 0),
                    'total_absent' => array_fill($fromDay, $numDays, 0),
                    'total_weekly_off' => array_fill($fromDay, $numDays, 0),
                ];
 
                $empList = [];
                if (isset($employeesByDeptDesig[$id][$desigId])) {
                    foreach ($employeesByDeptDesig[$id][$desigId] as $emp) {
                        $empDays = [];
                        for ($d = $fromDay; $d <= $toDay; $d++) {
                            $rec = $empDayStatus[$emp['id']][$d] ?? null;
                            
                            if ($rec) {
                                $status = resolveDashboardStatusForReport($rec);
                            } else {
                                $ed = $empDateRows[$emp['id']] ?? null;
                                $ds = "$year-" . sprintf('%02d', $month) . "-" . sprintf('%02d', $d);
                                $future = ($month == date('n') && $year == date('Y') && $d > (int)date('j'));
                                $active = $ed && $ed['doj'] && $ed['doj'] <= $ds && (empty($ed['dor']) || $ed['dor'] >= $ds);
                                $status = (!$future && $active && isset($attendanceEmpSet[$emp['id']])) ? 'A' : null;
                            }

                            $empDays[$d] = $status;
 
                            switch ($status) {
                                case 'P':
                                    $desigSummary['total_present'][$d]++;
                                    $deptSummary['total_present'][$d]++;
                                    break;
 
                                case 'SP':
                                    $desigSummary['total_single_punch'][$d]++;
                                    $deptSummary['total_single_punch'][$d]++;
                                    break;
                                case 'HD':
                                    $desigSummary['total_half_present'][$d]++;
                                    $deptSummary['total_half_present'][$d]++;
                                    break;
                                case 'WOP':
                                    $desigSummary['total_wo_present'][$d]++;
                                    $deptSummary['total_wo_present'][$d]++;
                                    break;
                                case 'WOHP':
                                    $desigSummary['total_wo_half_present'][$d]++;
                                    $deptSummary['total_wo_half_present'][$d]++;
                                    break;
                                case 'A':
                                    $desigSummary['total_absent'][$d]++;
                                    $deptSummary['total_absent'][$d]++;
                                    break;
                                case 'WO':
                                    $desigSummary['total_weekly_off'][$d]++;
                                    $deptSummary['total_weekly_off'][$d]++;
                                    break;
                            }
                        }
 
                        $empList[] = [
                            'employeeId' => $emp['id'],
                            'employeeCode' => $emp['code'],
                            'employeeName' => $emp['name'],
                            'days' => $empDays
                        ];
                    }
                }
 
                $desigDays = []; 
                $desigSum = 0;
                for ($d = $fromDay; $d <= $toDay; $d++) {
                    if ($d > date('j') && $month == date('n') && $year == date('Y')) {
                        $desigDays[$d] = null;
                    } else {
                        $desigDays[$d] = $desigSummary['total_present'][$d] + $desigSummary['total_half_present'][$d] + $desigSummary['total_wo_present'][$d] + $desigSummary['total_wo_half_present'][$d] + $desigSummary['total_single_punch'][$d];
                        $desigSum += $desigDays[$d];
                    }
                }
 
                $designations[] = [
                    'designationId' => $desigId,
                    'designationName' => $desig['parentName'] ? $desig['name'] . ' (' . $desig['parentName'] . ')' : $desig['name'],
                    'sortOrder' => $desig['sortOrder'],
                    'std_hc' => $desigStdHc,
                    'days' => $desigDays,
                    'avg_hc' => round($desigSum / $numDays),
                    'employees' => $empList,
                    'summary' => $desigSummary
                ];
            }
        }
 
        $departments[] = [
            'departmentId' => $id,
            'department' => $name,
            'sortOrder' => $deptSortOrder[$id] ?? 0,
            'std_hc' => $stdHc,
            'days' => $days,
            'avg_hc' => round($deptSum / $numDays),
            'designations' => $designations,
            'summary' => $deptSummary,
            'groupId' => $deptGroupMap[intval($id)]['groupId'] ?? null,
            'groupName' => $deptGroupMap[intval($id)]['groupName'] ?? null,
            'groupSortOrder' => $deptGroupMap[intval($id)]['groupSortOrder'] ?? null
        ];
    }
 
    for ($d = $fromDay; $d <= $toDay; $d++) {
        $summary['overtime_paid'][$d] = count($otEmployeesByDay[$d] ?? []);
        $summary['on_leave'][$d] = count($leaveEmployeesByDay[$d] ?? []);
        $summary['running_machines'][$d] = $dailyMachMap[$d] ?? '0.00';
        $summary['labor_per_machine'][$d] = $summary['running_machines'][$d] > 0 ? round($summary['total_present'][$d] / $summary['running_machines'][$d], 1) : 0;
    }
 
    $summary_avg = [];
    foreach ($summary as $key => $values) {
        if (is_array($values)) {
            $average = array_sum($values) / $numDays;
            $summary_avg[$key] = ($key === 'running_machines') ? round($average, 2) : round($average);
        }
    }
 
    $summary_employees = [];
    for ($d = $fromDay; $d <= $toDay; $d++) {
        $summary_employees[$d] = [
            'present' => $statusEmployeesByDay[$d]['present'] ?? [],
            'half_present' => $statusEmployeesByDay[$d]['half_present'] ?? [],
            'wo_present' => $statusEmployeesByDay[$d]['wo_present'] ?? [],
            'wo_half_present' => $statusEmployeesByDay[$d]['wo_half_present'] ?? [],
            'single_punch' => $statusEmployeesByDay[$d]['single_punch'] ?? [],
            'absent' => $statusEmployeesByDay[$d]['absent'] ?? [],
            'weekly_off' => $statusEmployeesByDay[$d]['weekly_off'] ?? [],
            'overtime_paid' => $otEmployeesByDay[$d] ?? [],
            'on_leave' => $leaveEmployeesByDay[$d] ?? [],
            'new_joinee' => $newJoineeEmployeesByDay[$d] ?? [],
            'left' => $leftEmployeesByDay[$d] ?? [],
        ];
    }
 
    echo json_encode([
        'success' => true,
        'departments' => $departments,
        'summary' => $summary,
        'summary_avg' => $summary_avg,
        'summary_employees' => $summary_employees,
        'total_std_hc' => array_sum($hcMap),
        'total_running_machines' => $totalStdMachines
    ]);
}

/**
 * GET fixed STD machine total for a location
 */
function handleGetMachineStd($input) {
    $sqlConn = getSQLServer();
    $scope = resolveScope($sqlConn, $input);
    $locFilter = resolveLocationFilter($scope, $input);

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            $targetUserId = intval($_SESSION['userId'] ?? 0);
        }
    } else {
        $targetUserId = intval($_SESSION['userId'] ?? 0);
    }

    $sql = "SELECT SUM(TotalMachines) AS TotalMachines FROM LocationMachineStdCount WHERE UserId = ? AND LocationId IN ({$locFilter['list']})";

    $stmt = sqlsrv_query($sqlConn, $sql, [$targetUserId]);

    $total = '0.00';
    if ($stmt && $row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $total = number_format((float)($row['TotalMachines'] ?? 0), 2, '.', '');
    }

    echo json_encode([
        'success' => true,
        'data' => ['location_id' => $locFilter['isAll'] ? 0 : $locFilter['single'], 'total_machines' => $total]
    ]);
}

/**
 * SAVE fixed STD machine total for a location (upsert)
 */
function handleUpdateMachineStd($input) {
    $locationId = intval($input['location_id'] ?? 0);
    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            $targetUserId = intval($_SESSION['userId'] ?? 0);
        }
    } else {
        $targetUserId = intval($_SESSION['userId'] ?? 0);
    }

    if ($locationId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Please select a specific location to update total machines.']);
        return;
    }

    $totalMachines = $input['total_machines'] ?? null;
    $dec = is_numeric($totalMachines) ? (float)$totalMachines : NAN;

    if (!is_finite($dec) || $dec < 0 || $dec > 99999999.99) {
        echo json_encode(['success' => false, 'message' => 'Invalid total machines value.']);
        return;
    }

    $totalMachines = number_format($dec, 2, '.', '');
    $sqlConn = getSQLServer();

    $stmt1 = sqlsrv_query($sqlConn, "UPDATE LocationMachineStdCount SET TotalMachines = ?, UpdatedAt = GETDATE() WHERE UserId = ? AND LocationId = ?", [$totalMachines, $targetUserId, $locationId]);

    if (!$stmt1) {
        echo json_encode(['success' => false, 'message' => 'Failed to update total machines', 'errors' => sqlsrv_errors()]);
        return;
    }
    
    $rowsUpdated = sqlsrv_rows_affected($stmt1);
    sqlsrv_free_stmt($stmt1);

    if ($rowsUpdated === 0) {
        $stmtInsert = sqlsrv_query($sqlConn, "INSERT INTO LocationMachineStdCount (UserId, LocationId, TotalMachines, UpdatedAt) VALUES (?, ?, ?, GETDATE())", [$targetUserId, $locationId, $totalMachines]);

        if (!$stmtInsert) {
            echo json_encode(['success' => false, 'message' => 'Failed to insert total machines', 'errors' => sqlsrv_errors()]);
            return;
        }
        
        sqlsrv_free_stmt($stmtInsert);
    }

    if ($targetUserId !== 16 && $targetUserId !== 37) {
        $stmtSum16 = sqlsrv_query($sqlConn, "SELECT ISNULL(SUM(TotalMachines), 0) AS Total FROM LocationMachineStdCount WHERE LocationId = ? AND UserId <> 16", [$locationId]);

        if (!$stmtSum16) {
            echo json_encode(['success' => false, 'message' => 'Failed to calculate master total', 'errors' => sqlsrv_errors()]);
            return;
        }

        $row16 = sqlsrv_fetch_array($stmtSum16, SQLSRV_FETCH_ASSOC);
        $masterTotal16 = number_format((float)$row16['Total'], 2, '.', '');
        sqlsrv_free_stmt($stmtSum16);

        $stmtUpdate16 = sqlsrv_query($sqlConn, "UPDATE LocationMachineStdCount SET TotalMachines = ?, UpdatedAt = GETDATE() WHERE UserId = 16 AND LocationId = ?", [$masterTotal16, $locationId]);

        if (!$stmtUpdate16) {
            echo json_encode(['success' => false, 'message' => 'Failed to update master total', 'errors' => sqlsrv_errors()]);
            return;
        }
        
        $rowsUpdated16 = sqlsrv_rows_affected($stmtUpdate16);
        sqlsrv_free_stmt($stmtUpdate16);

        if ($rowsUpdated16 === 0) {
            $stmtInsert16 = sqlsrv_query($sqlConn, "INSERT INTO LocationMachineStdCount (UserId, LocationId, TotalMachines, UpdatedAt) VALUES (16, ?, ?, GETDATE())", [$locationId, $masterTotal16]);

            if (!$stmtInsert16) {
                echo json_encode(['success' => false, 'message' => 'Failed to insert master total', 'errors' => sqlsrv_errors()]);
                return;
            }
            sqlsrv_free_stmt($stmtInsert16);
        }

        $isAssigned37 = false;
        $stmtCheck37 = sqlsrv_query($sqlConn, "SELECT LocationId FROM UserLocations WHERE UserId = 37 AND LocationId = ?", [$locationId]);
        if ($stmtCheck37) {
            if (sqlsrv_fetch_array($stmtCheck37, SQLSRV_FETCH_ASSOC)) {
                $isAssigned37 = true;
            }
            sqlsrv_free_stmt($stmtCheck37);
        }

        if ($isAssigned37) {
            $stmtSum37 = sqlsrv_query($sqlConn, "SELECT ISNULL(SUM(TotalMachines), 0) AS Total FROM LocationMachineStdCount WHERE LocationId = ? AND UserId <> 37", [$locationId]);

            if ($stmtSum37) {
                $row37 = sqlsrv_fetch_array($stmtSum37, SQLSRV_FETCH_ASSOC);
                $masterTotal37 = number_format((float)$row37['Total'], 2, '.', '');
                sqlsrv_free_stmt($stmtSum37);

                $stmtUpdate37 = sqlsrv_query($sqlConn, "UPDATE LocationMachineStdCount SET TotalMachines = ?, UpdatedAt = GETDATE() WHERE UserId = 37 AND LocationId = ?", [$masterTotal37, $locationId]);
                
                if ($stmtUpdate37) {
                    $rowsUpdated37 = sqlsrv_rows_affected($stmtUpdate37);
                    sqlsrv_free_stmt($stmtUpdate37);

                    if ($rowsUpdated37 === 0) {
                        $stmtInsert37 = sqlsrv_query($sqlConn, "INSERT INTO LocationMachineStdCount (UserId, LocationId, TotalMachines, UpdatedAt) VALUES (37, ?, ?, GETDATE())", [$locationId, $masterTotal37]);
                        if ($stmtInsert37) {
                            sqlsrv_free_stmt($stmtInsert37);
                        }
                    }
                }
            }
        }
    }

    echo json_encode(['success' => true]);
}

/**
 * GET per-day running machine values for a location + date range
 */
function handleGetDailyMachines($input) {
    $dateFrom = $input['date_from'];
    $dateTo = $input['date_to'];
    
    $sqlConn = getSQLServer();

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            $targetUserId = intval($_SESSION['userId'] ?? 0);
        }
    } else {
        $targetUserId = intval($_SESSION['userId'] ?? 0);
    }

    $scope = resolveScope($sqlConn, $input);
    $locFilter = resolveLocationFilter($scope, $input);

    if ($locFilter['isAll']) {
        $sql = "SELECT MachineDate, SUM(RunningMachines) AS RunningMachines FROM LocationDailyMachineCount WHERE UserId = ? AND LocationId IN ({$locFilter['list']}) AND MachineDate >= ? AND MachineDate <= ? GROUP BY MachineDate ORDER BY MachineDate ASC";
        $stmt = sqlsrv_query($sqlConn, $sql, [$targetUserId, $dateFrom, $dateTo]);
    } else {
        $sql = "SELECT MachineDate, RunningMachines FROM LocationDailyMachineCount WHERE UserId = ? AND LocationId = ? AND MachineDate >= ? AND MachineDate <= ? ORDER BY MachineDate ASC";
        $stmt = sqlsrv_query($sqlConn, $sql, [$targetUserId, $locFilter['single'], $dateFrom, $dateTo]);
    }

    $data = [];
    if ($stmt) {
        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $dateStr = $row['MachineDate']->format('Y-m-d');
            $data[$dateStr] = number_format((float)($row['RunningMachines'] ?? 0), 2, '.', '');
        }
    }

    echo json_encode(['success' => true, 'data' => $data]);
}

/**
 * SAVE per-day running machine values (bulk upsert)
 * items: [{ date: 'YYYY-MM-DD', running_machines: N }, ...]
 */
function handleBulkUpdateDailyMachines($input) {
    $locationId = intval($input['location_id']);
    
    if ($locationId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Please select a specific location to save daily machine counts.']);
        return;
    }
    
    $items = $input['items'] ?? [];
    
    $sqlConn = getSQLServer();

    $targetUserId = intval($input['targetUserId'] ?? 0);

    if (!empty($_SESSION['isMaster'])) {
        if ($targetUserId <= 0) {
            $targetUserId = intval($_SESSION['userId'] ?? 0);
        }
    } else {
        $targetUserId = intval($_SESSION['userId'] ?? 0);
    }

    $errors = [];

    foreach ($items as $item) {
        $date = $item['date'];
        $count = $item['running_machines'] ?? null;

        if (!is_numeric($count) || !is_finite((float)$count) || (float)$count < 0 || (float)$count > 99999999.99) {
            $errors[] = [
                'date' => $item['date'] ?? null,
                'message' => 'Invalid running machines value.'
            ];
        } else {
            $count = number_format((float)$count, 2, '.', '');

            $stmt1 = sqlsrv_query($sqlConn, "UPDATE LocationDailyMachineCount SET RunningMachines = ?, UpdatedAt = GETDATE() WHERE UserId = ? AND LocationId = ? AND MachineDate = ?", [$count, $targetUserId, $locationId, $date]);

            if (!$stmt1) {
                $errors[] = ['date' => $date, 'update' => sqlsrv_errors()];
            } else {
                $rowsUpdated = sqlsrv_rows_affected($stmt1);
                sqlsrv_free_stmt($stmt1);

                if ($rowsUpdated === 0) {
                    $stmtInsert = sqlsrv_query($sqlConn, "INSERT INTO LocationDailyMachineCount (UserId, LocationId, MachineDate, RunningMachines, UpdatedAt) VALUES (?, ?, ?, ?, GETDATE())", [$targetUserId, $locationId, $date, $count]);
                    
                    if (!$stmtInsert) {
                        $errors[] = ['date' => $date, 'insert' => sqlsrv_errors()];
                    } else {
                        sqlsrv_free_stmt($stmtInsert);
                    }
                }

                if ($targetUserId !== 16 && $targetUserId !== 37) {
                    $stmtSum16 = sqlsrv_query($sqlConn, "SELECT ISNULL(SUM(RunningMachines), 0) AS Total FROM LocationDailyMachineCount WHERE LocationId = ? AND MachineDate = ? AND UserId <> 16", [$locationId, $date]);

                    if (!$stmtSum16) {
                        $errors[] = ['date' => $date, 'sum_16' => sqlsrv_errors()];
                    } else {
                        $row16 = sqlsrv_fetch_array($stmtSum16, SQLSRV_FETCH_ASSOC);
                        $masterTotal16 = number_format((float)$row16['Total'], 2, '.', '');
                        sqlsrv_free_stmt($stmtSum16);

                        $stmtUpdate16 = sqlsrv_query($sqlConn, "UPDATE LocationDailyMachineCount SET RunningMachines = ?, UpdatedAt = GETDATE() WHERE UserId = 16 AND LocationId = ? AND MachineDate = ?", [$masterTotal16, $locationId, $date]);

                        if (!$stmtUpdate16) {
                            $errors[] = ['date' => $date, 'update_master_16' => sqlsrv_errors()];
                        } else {
                            $rowsUpdated16 = sqlsrv_rows_affected($stmtUpdate16);
                            sqlsrv_free_stmt($stmtUpdate16);

                            if ($rowsUpdated16 === 0) {
                                $stmtInsert16 = sqlsrv_query($sqlConn, "INSERT INTO LocationDailyMachineCount (UserId, LocationId, MachineDate, RunningMachines, UpdatedAt) VALUES (16, ?, ?, ?, GETDATE())", [$locationId, $date, $masterTotal16]);
                                if (!$stmtInsert16) {
                                    $errors[] = ['date' => $date, 'insert_master_16' => sqlsrv_errors()];
                                } else {
                                    sqlsrv_free_stmt($stmtInsert16);
                                }
                            }
                        }
                    }

                    $isAssigned37 = false;
                    $stmtCheck37 = sqlsrv_query($sqlConn, "SELECT LocationId FROM UserLocations WHERE UserId = 37 AND LocationId = ?", [$locationId]);
                    if ($stmtCheck37) {
                        if (sqlsrv_fetch_array($stmtCheck37, SQLSRV_FETCH_ASSOC)) {
                            $isAssigned37 = true;
                        }
                        sqlsrv_free_stmt($stmtCheck37);
                    }

                    if ($isAssigned37) {
                        $stmtSum37 = sqlsrv_query($sqlConn, "SELECT ISNULL(SUM(RunningMachines), 0) AS Total FROM LocationDailyMachineCount WHERE LocationId = ? AND MachineDate = ? AND UserId <> 37", [$locationId, $date]);

                        if ($stmtSum37) {
                            $row37 = sqlsrv_fetch_array($stmtSum37, SQLSRV_FETCH_ASSOC);
                            $masterTotal37 = number_format((float)$row37['Total'], 2, '.', '');
                            sqlsrv_free_stmt($stmtSum37);

                            $stmtUpdate37 = sqlsrv_query($sqlConn, "UPDATE LocationDailyMachineCount SET RunningMachines = ?, UpdatedAt = GETDATE() WHERE UserId = 37 AND LocationId = ? AND MachineDate = ?", [$masterTotal37, $locationId, $date]);
                            
                            if ($stmtUpdate37) {
                                $rowsUpdated37 = sqlsrv_rows_affected($stmtUpdate37);
                                sqlsrv_free_stmt($stmtUpdate37);

                                if ($rowsUpdated37 === 0) {
                                    $stmtInsert37 = sqlsrv_query($sqlConn, "INSERT INTO LocationDailyMachineCount (UserId, LocationId, MachineDate, RunningMachines, UpdatedAt) VALUES (37, ?, ?, ?, GETDATE())", [$locationId, $date, $masterTotal37]);
                                    if (!$stmtInsert37) {
                                        $errors[] = ['date' => $date, 'insert_master_37' => sqlsrv_errors()];
                                    } else {
                                        sqlsrv_free_stmt($stmtInsert37);
                                    }
                                }
                            } else {
                                $errors[] = ['date' => $date, 'update_master_37' => sqlsrv_errors()];
                            }
                        } else {
                            $errors[] = ['date' => $date, 'sum_37' => sqlsrv_errors()];
                        }
                    }
                }
            }
        }
    }

    if (!empty($errors)) {
        echo json_encode(['success' => false, 'message' => 'Some dates failed to save', 'errors' => $errors]);
        return;
    }

    echo json_encode(['success' => true]);
}

function resolveLocationFilter($scope, $input) {
    $locId = isset($input['location_id']) ? intval($input['location_id']) : 0;
    $allowed = !empty($scope['locations']) ? array_map('intval', $scope['locations']) : [];

    if ($locId > 0 && in_array($locId, $allowed)) {
        return ['isAll' => false, 'single' => $locId, 'list' => (string)$locId];
    }

    return ['isAll' => true, 'single' => null, 'list' => !empty($allowed) ? implode(',', $allowed) : '0'];
}

/**
 * Get individual Locations and eligible Custom Location Groups
 * for the selected admin.
 */
function handleGetLocations($input = []) {
    if (!empty($_SESSION['isMaster'])) {
        $targetUserId = intval($input['targetUserId'] ?? 0);

        if ($targetUserId <= 0) {
            echo json_encode([
                'success' => false,
                'message' => 'Invalid Admin selected.'
            ]);
            return;
        }
    } else {
        $targetUserId = intval($_SESSION['userId'] ?? 0);

        if ($targetUserId <= 0) {
            echo json_encode([
                'success' => false,
                'message' => 'Session expired. Please login again.'
            ]);
            return;
        }
    }

    $conn = getSQLServer();

    $currentUserId = intval($_SESSION['userId'] ?? 0);
    $isMaster = !empty($_SESSION['isMaster']);

    /*
     * STEP 1: Fetch permitted individual locations
     */
    if ($isMaster && $targetUserId === $currentUserId) {
        $sql = "SELECT LocationId, LocationName FROM Locations WITH (NOLOCK) WHERE IsActive = 1 ORDER BY LocationName ASC";
        $stmt = sqlsrv_query($conn, $sql);

    } else {
        $sql = "SELECT L.LocationId, L.LocationName FROM UserLocations UL WITH (NOLOCK) INNER JOIN Locations L WITH (NOLOCK) ON UL.LocationId = L.LocationId WHERE UL.UserId = ? AND L.IsActive = 1 ORDER BY L.LocationName ASC";
        $stmt = sqlsrv_query($conn, $sql, [$targetUserId]);
    }

    if ($stmt === false) {
        error_log('handleGetLocations Location SQL error: ' . print_r(sqlsrv_errors(), true));

        echo json_encode([
            'success' => false,
            'message' => 'Database query failed while fetching locations.'
        ]);

        return;
    }

    $data = [];
    $allowedLocationIds = [];

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $locationId = intval($row['LocationId']);
        $allowedLocationIds[] = $locationId;

        $data[] = [
            'type' => 'location',
            'location_id' => $locationId,
            'location_name' => $row['LocationName']
        ];
    }

    sqlsrv_free_stmt($stmt);

    $groupSql = "SELECT G.GroupId, G.GroupName, M.LocationId FROM CustomLocationGroups G WITH (NOLOCK) INNER JOIN CustomLocationGroupMapping M WITH (NOLOCK) ON G.GroupId = M.GroupId INNER JOIN Locations L WITH (NOLOCK) ON M.LocationId = L.LocationId WHERE G.Status = 1 AND L.IsActive = 1 ORDER BY G.GroupName ASC";

    $groupStmt = sqlsrv_query($conn, $groupSql);

    if ($groupStmt === false) {
        error_log('handleGetLocations Group SQL error: ' . print_r(sqlsrv_errors(), true));

        echo json_encode([
            'success' => false,
            'message' => 'Database query failed while fetching location groups.'
        ]);

        return;
    }

    $groups = [];

    while ($row = sqlsrv_fetch_array($groupStmt, SQLSRV_FETCH_ASSOC)) {
        $groupId = intval($row['GroupId']);

        if (!isset($groups[$groupId])) {
            $groups[$groupId] = [
                'group_id' => $groupId,
                'group_name' => $row['GroupName'],
                'location_ids' => []
            ];
        }

        $groups[$groupId]['location_ids'][] = intval($row['LocationId']);
    }

    sqlsrv_free_stmt($groupStmt);

    $allowedLocationLookup = array_flip($allowedLocationIds);

    foreach ($groups as $group) {
        $mappedLocationIds = array_unique($group['location_ids']);

        if (!empty($mappedLocationIds)) {
            $allLocationsAllowed = true;

            foreach ($mappedLocationIds as $locationId) {
                if (!isset($allowedLocationLookup[$locationId])) {
                    $allLocationsAllowed = false;
                    break;
                }
            }

            if ($allLocationsAllowed) {
                $data[] = [
                    'type' => 'group',
                    'group_id' => $group['group_id'],
                    'group_name' => $group['group_name'],
                    'location_ids' => array_values($mappedLocationIds)
                ];
            }
        }
    }

    echo json_encode([
        'success' => true,
        'data' => $data
    ]);
}

/**
 * Get simple list of departments filtered by Location 14
 */
function handleGetDepts($input = []) {
    $conn = getSQLServer();
    $scope = resolveScope($conn, $input);

    if (empty($scope['locations']) || empty($scope['departments'])) {
        echo json_encode(['success' => false, 'message' => 'Session expired. Please login again.']);
        return;
    }

    $locationList = implode(',', array_map('intval', $scope['locations']));
    $departmentList = implode(',', array_map('intval', $scope['departments']));

    $sql = "SELECT D.DepartmentId, D.DepartmentFName AS DepartmentName, D.std_hc, D.SortOrder FROM Departments D WITH (NOLOCK) INNER JOIN Employees E WITH (NOLOCK) ON D.DepartmentId = E.DepartmentId WHERE E.Location IN ($locationList) AND E.DepartmentId IN ($departmentList) AND E.Status = 'Working' GROUP BY D.DepartmentId, D.DepartmentFName, D.std_hc, D.SortOrder ORDER BY CASE WHEN D.SortOrder IS NULL THEN 1 ELSE 0 END, D.SortOrder ASC, D.DepartmentFName ASC;";

    $stmt = sqlsrv_query($conn, $sql);

    if ($stmt === false) {
        $errors = sqlsrv_errors();
        error_log('handleGetDepts SQL error: ' . print_r($errors, true));
        echo json_encode(['success' => false, 'message' => 'Database query failed', 'sql_error' => $errors]);
        return;
    }

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = $row;
    }
    echo json_encode($data);
}

/**
 * Get simple list of companies filtered by Location 14
 */
function handleGetCompanies($input = []) {
    $conn = getSQLServer();
    $scope = resolveScope($conn, $input);

    if (empty($scope['locations']) || empty($scope['companies'])) {
        echo json_encode(['success' => false, 'message' => 'Session expired. Please login again.']);
        return;
    }

    $locationList = implode(',', array_map('intval', $scope['locations']));
    $companyList = implode(',', array_map('intval', $scope['companies']));

    $sql = "SELECT C.CompanyId, C.CompanyFName AS CompanyName, C.SortOrder FROM Companies C WITH (NOLOCK) INNER JOIN Employees E WITH (NOLOCK) ON C.CompanyId = E.CompanyId WHERE E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.Status = 'Working' GROUP BY C.CompanyId, C.CompanyFName, C.SortOrder ORDER BY CASE WHEN C.SortOrder IS NULL THEN 1 ELSE 0 END, C.SortOrder ASC, C.CompanyFName ASC;";

    $stmt = sqlsrv_query($conn, $sql);

    if ($stmt === false) {
        $errors = sqlsrv_errors();
        error_log('handleGetCompanies SQL error: ' . print_r($errors, true));
        echo json_encode(['success' => false, 'message' => 'Database query failed', 'sql_error' => $errors]);
        return;
    }

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = $row;
    }
    echo json_encode($data);
}


/**
 * Get simple list of active shifts for employees at Location 14
 */
function handleGetShifts($input = []) {
    $conn = getSQLServer();
    $scope = resolveScope($conn, $input);

    if (empty($scope['locations']) || empty($scope['companies'])) {
        echo json_encode(['success' => false, 'message' => 'Session expired. Please login again.']);
        return;
    }

    $locationList = implode(',', array_map('intval', $scope['locations']));
    $companyList = implode(',', array_map('intval', $scope['companies']));

    $sql = "SELECT DISTINCT S.ShiftId, S.ShiftName FROM Employees E WITH (NOLOCK) CROSS APPLY (SELECT TOP 1 S.ShiftId, S.ShiftName FROM EmployeeShift ES WITH (NOLOCK) JOIN Shifts S WITH (NOLOCK) ON ES.ShiftId = S.ShiftId WHERE ES.EmployeeId = E.EmployeeId AND S.RecordStatus = '1' ORDER BY ES.Shiftdate DESC) S WHERE E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.Status = 'Working' ORDER BY S.ShiftName ASC";

    $stmt = sqlsrv_query($conn, $sql);

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = $row;
    }
    echo json_encode($data);
}

/**
 * Setup Database (Admin only or run once)
 */
function handleSetupDB() {
    $db = @new mysqli(MYSQL_HOST, MYSQL_USER, MYSQL_PASS);
    if ($db->connect_error) {
        $db = @new mysqli(MYSQL_HOST, MYSQL_USER, '');
        if ($db->connect_error) {
            die(json_encode(['success' => false, 'message' => 'MySQL Connection failed: ' . $db->connect_error]));
        }
    }
    $db->query("CREATE DATABASE IF NOT EXISTS `" . MYSQL_DB . "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $db->select_db(MYSQL_DB);

    $db->query("CREATE TABLE IF NOT EXISTS `users` (`id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, `username` VARCHAR(50) NOT NULL UNIQUE, `name` VARCHAR(120) NOT NULL, `password_hash` VARCHAR(255) NOT NULL, `role` ENUM('admin','hr','viewer') DEFAULT 'viewer', `is_active` TINYINT(1) DEFAULT 1, `last_login` DATETIME, `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP)");

    // Add default admin if not exists
    $hash = password_hash('Admin@1234', PASSWORD_BCRYPT);
    $stmt = $db->prepare("INSERT IGNORE INTO users (username, name, password_hash, role) VALUES ('admin', 'Administrator', ?, 'admin')");
    if ($stmt) {
        $stmt->bind_param('s', $hash);
        $stmt->execute();
        $stmt->close();
    }

    echo json_encode(['success' => true, 'message' => 'Database setup successful']);
}


function handleGetDesignationsOrder() {
    $conn = getSQLServer();

    $locationList = !empty($_SESSION['locations']) ? implode(',', array_map('intval', $_SESSION['locations'])) : '0';
    $companyList = !empty($_SESSION['companies']) ? implode(',', array_map('intval', $_SESSION['companies'])) : '0';
    $departmentList = !empty($_SESSION['departments']) ? implode(',', array_map('intval', $_SESSION['departments'])) : '0';

    $sql = "SELECT DISTINCT D.DepartmentId, D.DepartmentFName as DepartmentName, DG.DesignationId, DG.DesignationsName, ISNULL(DSO.SortOrder, 0) as sortOrder FROM Employees E WITH (NOLOCK) INNER JOIN Departments D WITH (NOLOCK) ON E.DepartmentId = D.DepartmentId INNER JOIN Designations DG WITH (NOLOCK) ON E.Designation = DG.DesignationId LEFT JOIN departmentDeginationSortOrder DSO WITH (NOLOCK) ON D.DepartmentId = DSO.DepartmentId AND DG.DesignationId = DSO.DesignationId WHERE E.RecordStatus = 1 AND D.RecordStatus = 1 AND E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.DepartmentId IN ($departmentList) ORDER BY D.DepartmentFName ASC, sortOrder ASC, DG.DesignationsName ASC";

    $stmt = sqlsrv_query($conn, $sql);
    $data = [];
    if ($stmt) {
        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $deptId = $row['DepartmentId'];
            if (!isset($data[$deptId])) {
                $data[$deptId] = [
                    'id' => $deptId,
                    'name' => $row['DepartmentName'],
                    'designations' => []
                ];
            }
            $data[$deptId]['designations'][] = [
                'id' => $row['DesignationId'],
                'name' => $row['DesignationsName'],
                'sortOrder' => intval($row['sortOrder'])
            ];
        }
    }

    $debugSql = "SELECT * FROM departmentDeginationSortOrder";
    $debugStmt = sqlsrv_query($conn, $debugSql);
    $debugData = [];
    if ($debugStmt) {
        while ($row = sqlsrv_fetch_array($debugStmt, SQLSRV_FETCH_ASSOC)) {
            $debugData[] = $row;
        }
    }

    echo json_encode([
        'success' => true,
        'data' => array_values($data),
        'debug_raw' => $debugData
    ]);
}

function handleSaveDesignationsOrder($input) {
    $conn = getSQLServer();
    $items = isset($input['items']) ? $input['items'] : [];

    $success = true;

    foreach ($items as $item) {
        $deptId = intval($item['deptId']);
        $id = intval($item['id']);
        $sortOrder = intval($item['sortOrder']);
        
        $sqlUpdate = "UPDATE [eSSLSmartOffice].[dbo].[departmentDeginationSortOrder] SET SortOrder = ? WHERE DepartmentId = ? AND DesignationId = ?";
        $stmtUpdate = sqlsrv_query($conn, $sqlUpdate, [$sortOrder, $deptId, $id]);
        
        if ($stmtUpdate) {
            $rowsAffected = sqlsrv_rows_affected($stmtUpdate);
            if ($rowsAffected === 0) {
                $sqlInsert = "INSERT INTO [eSSLSmartOffice].[dbo].[departmentDeginationSortOrder] (DepartmentId, DesignationId, SortOrder) VALUES (?, ?, ?)";
                $stmtInsert = sqlsrv_query($conn, $sqlInsert, [$deptId, $id, $sortOrder]);
                if (!$stmtInsert) {
                    $success = false;
                }
            }
        } else {
            $success = false;
        }
    }

    echo json_encode([
        'success' => $success,
        'message' => $success ? 'Designation orders updated successfully' : 'Some updates failed'
    ]);
}


function handleGetCompaniesOrder() {
    // Add this session check first - same pattern as handleGetDepts()
    if (empty($_SESSION['locations']) || empty($_SESSION['companies'])) {
        echo json_encode(['success' => false, 'message' => 'Session expired. Please login again.']);
        return;
    }

    $conn = getSQLServer();

    $locationList = implode(',', array_map('intval', $_SESSION['locations']));
    $companyList  = implode(',', array_map('intval', $_SESSION['companies']));

    $sql = "SELECT C.CompanyId, C.CompanyFName AS CompanyName, C.SortOrder FROM Companies C WITH (NOLOCK) INNER JOIN Employees E WITH (NOLOCK) ON C.CompanyId = E.CompanyId WHERE E.Location IN ($locationList) AND E.CompanyId IN ($companyList) AND E.Status = 'Working' GROUP BY C.CompanyId, C.CompanyFName, C.SortOrder ORDER BY CASE WHEN C.SortOrder IS NULL THEN 1 ELSE 0 END, C.SortOrder, C.CompanyFName";
    
    $stmt = sqlsrv_query($conn, $sql);
    
    // Add this error check - this is what's missing and causing the 500
    if (!$stmt) {
        echo json_encode([
            'success' => false,
            'message' => 'Query failed',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }
    
    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = [
            'id' => $row['CompanyId'],
            'name' => $row['CompanyName'],
            'sortOrder' => $row['SortOrder']
        ];
    }

    echo json_encode(['success' => true, 'data' => $data]);
}

function handleSaveCompaniesOrder($input) {
    $conn = getSQLServer();
    $items = isset($input['items']) ? $input['items'] : [];

    $success = true;
    foreach ($items as $item) {
        $companyId = intval($item['id']);
        $sortOrder = isset($item['sortOrder']) && $item['sortOrder'] !== '' ? intval($item['sortOrder']) : null;

        $sql = "UPDATE Companies SET SortOrder = ? WHERE CompanyId = ?";
        $params = [$sortOrder, $companyId];
        $stmt = sqlsrv_query($conn, $sql, $params);

        if (!$stmt) {
            $success = false;
        }
    }

    echo json_encode([
        'success' => $success,
        'message' => $success ? 'Company order saved successfully' : 'Some updates failed'
    ]);
}

function handleGetLocationsOrder() {
    $conn = getSQLServer();

    $sql = "SELECT LocationId, LocationName, SortOrder FROM Locations WITH (NOLOCK) WHERE IsActive = 1 ORDER BY CASE WHEN SortOrder IS NULL THEN 1 ELSE 0 END, SortOrder ASC, LocationName ASC";

    $stmt = sqlsrv_query($conn, $sql);

    if (!$stmt) {
        echo json_encode([
            'success' => false,
            'message' => 'Could not load location sort order',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    $data = [];

    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = [
            'id' => (int)$row['LocationId'],
            'name' => $row['LocationName'],
            'sortOrder' => $row['SortOrder'] !== null ? (int)$row['SortOrder'] : null
        ];
    }

    echo json_encode(['success' => true, 'data' => $data]);
}

function handleSaveLocationsOrder($input) {
    $conn = getSQLServer();
    $items = $input['items'] ?? [];
    $success = true;
    $errors = [];

    foreach ($items as $item) {
        $locationId = isset($item['id']) ? (int)$item['id'] : 0;

        if ($locationId <= 0) {
            $success = false;
            $errors[] = 'Invalid location ID';
            continue;
        }

        $sortOrder = (!isset($item['sortOrder']) || $item['sortOrder'] === '') ? null : (int)$item['sortOrder'];

        $stmt = sqlsrv_query($conn, "UPDATE Locations SET SortOrder = ? WHERE LocationId = ?", [$sortOrder, $locationId]);

        if (!$stmt) {
            $success = false;
            $errors[] = [
                'id' => $locationId,
                'errors' => sqlsrv_errors()
            ];
        }
    }

    echo json_encode([
        'success' => $success,
        'message' => $success ? 'Location order saved successfully' : 'Some location orders could not be saved',
        'errors' => $errors
    ]);
}

function handleGetDepartmentsOrder() {
    $conn = getSQLServer();

    $locationList = !empty($_SESSION['locations'])   ? implode(',', array_map('intval', $_SESSION['locations']))   : '0';
    $departmentList = !empty($_SESSION['departments']) ? implode(',', array_map('intval', $_SESSION['departments'])) : '0';

    $sql = "SELECT D.DepartmentId, D.DepartmentFName AS DepartmentName, D.SortOrder FROM Departments D WITH (NOLOCK) INNER JOIN Employees E WITH (NOLOCK) ON D.DepartmentId = E.DepartmentId WHERE E.Location IN ($locationList) AND E.DepartmentId IN ($departmentList) AND E.Status = 'Working' GROUP BY D.DepartmentId, D.DepartmentFName, D.SortOrder ORDER BY CASE WHEN D.SortOrder IS NULL OR D.SortOrder = 0 THEN 1 ELSE 0 END, D.SortOrder ASC, D.DepartmentFName ASC";

    $stmt = sqlsrv_query($conn, $sql);
    $data = [];
    if ($stmt) {
        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $data[] = [
                'id' => $row['DepartmentId'],
                'name' => $row['DepartmentName'],
                'sortOrder' => $row['SortOrder']
            ];
        }
    }

    echo json_encode(['success' => true, 'data' => $data]);
}

function handleSaveDepartmentsOrder($input) {
    $conn = getSQLServer();
    $items = isset($input['items']) ? $input['items'] : [];

    $success = true;
    foreach ($items as $item) {
        $deptId = intval($item['id']);
        $sortOrder = isset($item['sortOrder']) && $item['sortOrder'] !== '' ? intval($item['sortOrder']) : null;

        $sql = "UPDATE Departments SET SortOrder = ? WHERE DepartmentId = ?";
        $params = [$sortOrder, $deptId];
        $stmt = sqlsrv_query($conn, $sql, $params);

        if (!$stmt) {
            $success = false;
        }
    }

    echo json_encode([
        'success' => $success,
        'message' => $success ? 'Department order saved successfully' : 'Some updates failed'
    ]);
}


function handleGetDesignationGlobalOrder() {
    $conn = getSQLServer();
    $sql = "SELECT DesignationId, DesignationsName, SortOrder FROM Designations WITH (NOLOCK) ORDER BY CASE WHEN SortOrder IS NULL THEN 1 ELSE 0 END, SortOrder ASC, DesignationsName ASC";
    $stmt = sqlsrv_query($conn, $sql);

    if (!$stmt) {
        echo json_encode([
            'success' => false,
            'message' => 'Query failed',
            'errors' => sqlsrv_errors()
        ]);
        return;
    }

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = [
            'id' => $row['DesignationId'],
            'name' => $row['DesignationsName'],
            'sortOrder' => $row['SortOrder'] !== null ? intval($row['SortOrder']) : null
        ];
    }
    echo json_encode(['success' => true, 'data' => $data]);
}

function handleDashboardDesignationParents() {
    if (!isset($_SESSION['userId'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Not logged in']);
        return;
    }

    $sql = "SELECT child.DesignationId, parent.DesignationId AS ParentId, parent.DesignationsName AS ParentName
            FROM Designations child
            JOIN Designations parent ON parent.DesignationId = child.ParentDesignationId";
    $stmt = sqlsrv_query(getSQLServer(), $sql);
    if (!$stmt) {
        echo json_encode(['success' => false, 'message' => 'Unable to load dashboard designation parents']);
        return;
    }

    $parents = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $parents[intval($row['DesignationId'])] = [
            'id' => intval($row['ParentId']),
            'name' => $row['ParentName']
        ];
    }
    sqlsrv_free_stmt($stmt);
    echo json_encode(['success' => true, 'data' => (object)$parents]);
}

function handleGetDesignationParentMapping() {
    $conn = getSQLServer();
    $sql = "SELECT DesignationId, DesignationsName, ParentDesignationId FROM Designations WITH (NOLOCK) ORDER BY CASE WHEN SortOrder IS NULL THEN 2 WHEN SortOrder = 0 THEN 1 ELSE 0 END, SortOrder ASC, DesignationsName ASC";
    $stmt = sqlsrv_query($conn, $sql);

    if (!$stmt) {
        echo json_encode(['success' => false, 'message' => 'Unable to load designation parent mapping']);
        return;
    }

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = [
            'id' => intval($row['DesignationId']),
            'name' => $row['DesignationsName'],
            'parentDesignationId' => $row['ParentDesignationId'] !== null ? intval($row['ParentDesignationId']) : null
        ];
    }
    sqlsrv_free_stmt($stmt);

    echo json_encode(['success' => true, 'data' => $data]);
}

function handleSaveDesignationParentMapping($input) {
    $designationId = filter_var($input['designationId'] ?? null, FILTER_VALIDATE_INT);
    $rawParentId = $input['parentDesignationId'] ?? null;
    $parentDesignationId = $rawParentId === null || $rawParentId === ''
        ? null
        : filter_var($rawParentId, FILTER_VALIDATE_INT);

    if ($designationId === false || $designationId < 1 ||
        ($parentDesignationId !== null && ($parentDesignationId === false || $parentDesignationId < 1))) {
        echo json_encode(['success' => false, 'message' => 'Invalid designation selection']);
        return;
    }

    $conn = getSQLServer();
    $stmt = sqlsrv_query($conn, "SELECT DesignationId, ParentDesignationId FROM Designations WITH (NOLOCK)");
    if (!$stmt) {
        echo json_encode(['success' => false, 'message' => 'Unable to validate designation hierarchy']);
        return;
    }

    $parentByDesignation = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $id = intval($row['DesignationId']);
        $parentByDesignation[$id] = $row['ParentDesignationId'] !== null
            ? intval($row['ParentDesignationId'])
            : null;
    }
    sqlsrv_free_stmt($stmt);

    if (!array_key_exists($designationId, $parentByDesignation)) {
        echo json_encode(['success' => false, 'message' => 'Designation not found']);
        return;
    }
    if ($parentDesignationId !== null && !array_key_exists($parentDesignationId, $parentByDesignation)) {
        echo json_encode(['success' => false, 'message' => 'Parent designation not found']);
        return;
    }
    if ($parentDesignationId === $designationId) {
        echo json_encode(['success' => false, 'message' => 'A designation cannot be its own parent']);
        return;
    }

    $visited = [];
    $currentId = $parentDesignationId;
    while ($currentId !== null) {
        if ($currentId === $designationId || isset($visited[$currentId])) {
            echo json_encode(['success' => false, 'message' => 'This parent would create a designation hierarchy cycle']);
            return;
        }
        $visited[$currentId] = true;
        $currentId = $parentByDesignation[$currentId] ?? null;
    }

    $update = sqlsrv_query(
        $conn,
        "UPDATE Designations SET ParentDesignationId = ? WHERE DesignationId = ?",
        [$parentDesignationId, $designationId]
    );
    if (!$update) {
        echo json_encode(['success' => false, 'message' => 'Unable to save designation parent']);
        return;
    }
    sqlsrv_free_stmt($update);

    echo json_encode(['success' => true, 'message' => 'Parent designation saved successfully']);
}

function handleSaveDesignationGlobalOrder($input) {
    $conn = getSQLServer();
    $items = isset($input['items']) ? $input['items'] : [];
    $success = true;
    $errorLog = [];

    foreach ($items as $item) {
        $id = intval($item['id']);
        $sortOrder = isset($item['sortOrder']) && $item['sortOrder'] !== '' ? intval($item['sortOrder']) : null;

        $stmt = sqlsrv_query($conn, "UPDATE Designations SET SortOrder = ? WHERE DesignationId = ?", [$sortOrder, $id]);

        if (!$stmt) {
            $success = false;
            $errorLog[] = ['id' => $id, 'errors' => sqlsrv_errors()];
        }
    }

    echo json_encode([
        'success' => $success,
        'message' => $success ? 'Designation order saved successfully' : 'Some updates failed',
        'errors' => $errorLog
    ]);
}


function handleGetDesignationFamilies() {
    $conn = getSQLServer();

    $sql = "SELECT F.Id AS FamilyId, F.FamilyName, F.SortOrder, D.DesignationId, D.DesignationsName FROM DesignationFamily F WITH (NOLOCK) LEFT JOIN DesignationFamilyMapping M WITH (NOLOCK) ON M.FamilyId = F.Id LEFT JOIN Designations D WITH (NOLOCK) ON D.DesignationId = M.DesignationId ORDER BY CASE WHEN F.SortOrder IS NULL THEN 1 ELSE 0 END, F.SortOrder ASC, F.FamilyName ASC, D.DesignationsName ASC";

    $stmt = sqlsrv_query($conn, $sql);

    if (!$stmt) {
        echo json_encode(['success' => false, 'message' => 'Query failed', 'errors' => sqlsrv_errors()]);
        return;
    }

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $famId = $row['FamilyId'];
        if (!isset($data[$famId])) {
            $data[$famId] = [
                'id' => $famId,
                'name' => $row['FamilyName'],
                'sortOrder' => intval($row['SortOrder']),
                'designations' => []
            ];
        }
        if ($row['DesignationId']) {
            $data[$famId]['designations'][] = [
                'id' => $row['DesignationId'],
                'name' => $row['DesignationsName']
            ];
        }
    }

    echo json_encode(['success' => true, 'data' => array_values($data)]);
}


function handleSaveDesignationFamily($input) {
    $conn = getSQLServer();

    $id = isset($input['id']) ? intval($input['id']) : 0;
    $name = isset($input['familyName']) ? trim($input['familyName']) : '';
    $sortOrder = isset($input['sortOrder']) && $input['sortOrder'] !== '' ? intval($input['sortOrder']) : 0;

    if (empty($name)) {
        echo json_encode(['success' => false, 'message' => 'Family name is required']);
        return;
    }

    if ($id > 0) {
        $sql = "UPDATE DesignationFamily SET FamilyName = ?, SortOrder = ? WHERE Id = ?";
        $stmt = sqlsrv_query($conn, $sql, [$name, $sortOrder, $id]);
    } else {
        $sql = "INSERT INTO DesignationFamily (FamilyName, SortOrder) VALUES (?, ?)";
        $stmt = sqlsrv_query($conn, $sql, [$name, $sortOrder]);

        if ($stmt) {
            $idStmt = sqlsrv_query($conn, "SELECT SCOPE_IDENTITY() AS NewId");
            $idRow = sqlsrv_fetch_array($idStmt, SQLSRV_FETCH_ASSOC);
            $id = intval($idRow['NewId']);
        }
    }

    if (!$stmt) {
        echo json_encode(['success' => false, 'message' => 'Save failed', 'errors' => sqlsrv_errors()]);
        return;
    }

    echo json_encode(['success' => true, 'id' => $id, 'message' => 'Family saved successfully']);
}


function handleDeleteDesignationFamily($input) {
    $conn = getSQLServer();
    $id = isset($input['id']) ? intval($input['id']) : 0;

    if ($id <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid family id']);
        return;
    }

    $sql = "DELETE FROM DesignationFamily WHERE Id = ?";
    $stmt = sqlsrv_query($conn, $sql, [$id]);

    if (!$stmt) {
        echo json_encode(['success' => false, 'message' => 'Delete failed', 'errors' => sqlsrv_errors()]);
        return;
    }

    echo json_encode(['success' => true, 'message' => 'Family deleted successfully']);
}


function handleSaveDesignationFamilyMapping($input) {
    $conn = getSQLServer();

    $familyId = isset($input['familyId']) ? intval($input['familyId']) : 0;
    $designationIds = isset($input['designationIds']) ? $input['designationIds'] : [];

    if ($familyId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid family id']);
        return;
    }

    $sqlDelete = "DELETE FROM DesignationFamilyMapping WHERE FamilyId = ?";
    sqlsrv_query($conn, $sqlDelete, [$familyId]);

    $success = true;
    foreach ($designationIds as $desigId) {
        $desigId = intval($desigId);
        if ($desigId <= 0) continue;

        sqlsrv_query($conn, "DELETE FROM DesignationFamilyMapping WHERE DesignationId = ?", [$desigId]);

        $sqlInsert = "INSERT INTO DesignationFamilyMapping (FamilyId, DesignationId) VALUES (?, ?)";
        $stmtInsert = sqlsrv_query($conn, $sqlInsert, [$familyId, $desigId]);

        if (!$stmtInsert) {
            $success = false;
        }
    }

    echo json_encode([
        'success' => $success,
        'message' => $success ? 'Designations assigned successfully' : 'Some assignments failed'
    ]);
}



function handleGetUnmappedDesignations() {
    $conn = getSQLServer();

    $sql = "SELECT D.DesignationId, D.DesignationsName FROM Designations D WITH (NOLOCK) WHERE D.DesignationId NOT IN (SELECT DesignationId FROM DesignationFamilyMapping) ORDER BY D.DesignationsName ASC";

    $stmt = sqlsrv_query($conn, $sql);

    if (!$stmt) {
        echo json_encode(['success' => false, 'message' => 'Query failed', 'errors' => sqlsrv_errors()]);
        return;
    }

    $data = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $data[] = [
            'id' => $row['DesignationId'],
            'name' => $row['DesignationsName']
        ];
    }

    echo json_encode(['success' => true, 'data' => $data]);
}


function handleLogout() {
    unset($_SESSION['userId']);
    unset($_SESSION['locations']);
    unset($_SESSION['companies']);
    unset($_SESSION['departments']);

    session_unset();
    session_destroy();

    echo json_encode([
        'success' => true,
        'message' => 'Logout successful'
    ]);
}


