<?php

ini_set('display_errors', 1);
error_reporting(E_ALL);
ini_set('max_execution_time', 0);

header('Content-Type: application/json');
date_default_timezone_set('Asia/Kolkata');

/*
 * SECOND SHIFT (OVERTIME) FROM DeviceLogs ONLY
 *
 * Every DeviceLogId is recorded exactly once:
 *   - NewAttendanceLogs_M_Y        : night IN  -> InDeviceLogId, night OUT -> OutDeviceLogId
 *   - OverTimeAttendanceCheck_M_Y  : every other punch that was checked (day in, day out, repeats, no double shift ...)
 *
 * Each run continues from the first DeviceLogId that is not yet in either table.
 * A day is decided only after its night OUT window is over (next day 11:00),
 * so punches of today / yesterday-before-11:00 wait for a later run.
 */

/* ---------------- SET MONTH AND YEAR TO PROCESS ---------------- */
$processYear  = 2026;
$processMonth = 11;
/* ---------------------------------------------------------------- */

const NIGHT_IN_FROM  = '17:00:00';   // second shift IN: same day between these times
const NIGHT_IN_TO    = '23:59:59';
const NIGHT_OUT_FROM = '05:00:00';   // second shift OUT: next day between these times
const NIGHT_OUT_TO   = '11:00:00';

const MIN_DAY_SHIFT_MINUTES = 15; 

const MANUAL_DEVICE_ID = 5;

$sqlConfig = [
    "server" => "10.2.30.13",
    "database" => "eSSLSmartOffice",
    "uid" => "sa",
    "pwd" => "Wpl@123"
];

$logFolder = __DIR__ . '/logs';

if (!is_dir($logFolder)) {
    mkdir($logFolder, 0777, true);
}

$debugLogFile = $logFolder . '/second_shift_attendance_' . date('m') . '_' . date('Y') . '.log';

/* =====================================================================
   HELPERS
   ===================================================================== */

function writeDebugLog($message) {
    global $debugLogFile;
    file_put_contents($debugLogFile, "[" . date('Y-m-d H:i:s') . "] " . $message . PHP_EOL, FILE_APPEND | LOCK_EX);
}

function q($conn, $sql, $params = []) {
    $stmt = sqlsrv_query($conn, $sql, $params);

    if (!$stmt) {
        writeDebugLog("SQL ERROR: " . json_encode(sqlsrv_errors()) . " | SQL: " . $sql);
        die(json_encode(sqlsrv_errors()));
    }

    return $stmt;
}

function tableExists($conn, $table) {
    $row = sqlsrv_fetch_array(q($conn, "SELECT OBJECT_ID('dbo.$table') AS TableId"), SQLSRV_FETCH_ASSOC);
    return !empty($row['TableId']);
}

function columnExists($conn, $table, $column) {
    $row = sqlsrv_fetch_array(
        q($conn, "SELECT COL_LENGTH('dbo.$table', ?) AS Len", [$column]),
        SQLSRV_FETCH_ASSOC
    );
    return !empty($row['Len']);
}

// NewAttendanceLogs table in the NEW format (Id, InDeviceLogId, OutDeviceLogId, ...)
function isNewDestTable($conn, $table) {
    return tableExists($conn, $table) && columnExists($conn, $table, 'EmployeeId') && columnExists($conn, $table, 'InDeviceLogId') && columnExists($conn, $table, 'OutDeviceLogId');
}

// OverTimeAttendanceCheck table in the NEW format (Id, DeviceLogId, CreatedAt)
function isNewTrackTable($conn, $table) {
    return tableExists($conn, $table) && columnExists($conn, $table, 'DeviceLogId');
}

// '2026-12-01' -> '12_2026'
function monthSuffix($date) {
    return (int) date('n', strtotime($date)) . '_' . date('Y', strtotime($date));
}

function monthStartOf($date) {
    return date('Y-m-01', strtotime($date));
}

function toDateTimeString($value) {
    if ($value instanceof DateTime) {
        return $value->format('Y-m-d H:i:s');
    }
    return date('Y-m-d H:i:s', strtotime($value));
}

function durationHMS($fromStr, $toStr) {
    $seconds = strtotime($toStr) - strtotime($fromStr);

    if ($seconds <= 0) {
        return null;
    }

    return sprintf("%02d:%02d:%02d", floor($seconds / 3600), floor(($seconds % 3600) / 60), $seconds % 60);
}

function sortByTime($a, $b) {
    $c = strcmp($a['s'], $b['s']);

    if ($c !== 0) {
        return $c;
    }

    return $a['id'] <=> $b['id'];
}

// group key = "UserId|Y-m-d" ; process older dates first
function compareGroupKeys($a, $b) {
    $pa = explode('|', $a, 2);
    $pb = explode('|', $b, 2);

    $c = strcmp($pa[1], $pb[1]);

    if ($c !== 0) {
        return $c;
    }

    return strcmp($pa[0], $pb[0]);
}

// IN,IN,IN,OUT,OUT,IN -> IN,OUT,IN  (keep first of repeated same-direction punches)
function collapsePunches($punches) {
    $out = [];

    foreach ($punches as $p) {
        if (empty($out)) {
            $out[] = $p;
        } else if ($out[count($out) - 1]['dir'] !== $p['dir']) {
            $out[] = $p;
        }
    }

    return $out;
}

function patternString($punches) {
    $parts = [];

    foreach ($punches as $p) {
        $parts[] = $p['dir'] . '@' . substr($p['s'], 11);
    }

    return implode(' > ', $parts);
}

/*
 * SQL condition (alias D = DeviceLogs row) that is TRUE only for DeviceLogIds
 * of month $mStart that are NOT yet recorded anywhere.
 * Returns [sqlCondition, params].
 */
function buildNotRecordedFilter($conn, $mStart) {
    $suffix      = monthSuffix($mStart);
    $nextMStart  = date('Y-m-01', strtotime($mStart . ' +1 month'));
    $prevSuffix  = monthSuffix(date('Y-m-01', strtotime($mStart . ' -1 month')));

    $destTable     = "NewAttendanceLogs_" . $suffix;
    $prevDestTable = "NewAttendanceLogs_" . $prevSuffix;
    $trackTable    = "OverTimeAttendanceCheck_" . $suffix;

    $parts  = [];
    $params = [];

    if (isNewDestTable($conn, $destTable)) {
        // used as night IN in this month
        $parts[] = "NOT EXISTS (SELECT 1 FROM dbo.$destTable N1 WHERE N1.InDeviceLogId = D.DeviceLogId)";

        // used as night OUT, where the OUT punch itself is in this month
        $parts[] = "NOT EXISTS (SELECT 1 FROM dbo.$destTable N2 WHERE N2.OutDeviceLogId = D.DeviceLogId AND N2.OutPunchDate >= ? AND N2.OutPunchDate < ?)";
        $params[] = $mStart;
        $params[] = $nextMStart;
    }

    if (isNewDestTable($conn, $prevDestTable)) {
        // night that started last month (e.g. 31st) and ended in this month (1st)
        $parts[] = "NOT EXISTS (SELECT 1 FROM dbo.$prevDestTable N3 WHERE N3.OutDeviceLogId = D.DeviceLogId AND N3.OutPunchDate >= ? AND N3.OutPunchDate < ?)";
        $params[] = $mStart;
        $params[] = $nextMStart;
    }

    if (isNewTrackTable($conn, $trackTable)) {
        $parts[] ="NOT EXISTS (SELECT 1 FROM dbo.$trackTable T WHERE T.DeviceLogId = D.DeviceLogId)";
    }

    if (empty($parts)) {
        return ["1 = 1", []];
    }

    return [implode(" AND ", $parts), $params];
}

/*
 * Finds the night OUT: first OUT of this user on $nextDate between NIGHT_OUT_FROM and NIGHT_OUT_TO,
 * after the night IN, not already recorded and not already used in this run.
 * Returns punch array (with 'sameMonth' flag) or null.
 */
function findNightOut($conn, $byUser, $usedNow, $userId, $nextDate, $nightInStr, $mStart) {
    $from = $nextDate . ' ' . NIGHT_OUT_FROM;
    $to   = $nextDate . ' ' . NIGHT_OUT_TO;

    $candidates = [];
    $sameMonth  = (monthStartOf($nextDate) === $mStart);

    if ($sameMonth) {
        // next day is in the same month: use the unrecorded punches already loaded
        if (isset($byUser[$userId])) {
            $candidates = $byUser[$userId];
        }
    } else {
        // next day is in the next month (night of the last day of the month)
        $nextMStart  = monthStartOf($nextDate);
        $deviceTable = "DeviceLogs_" . monthSuffix($nextMStart);

        if (tableExists($conn, $deviceTable)) {
            $filter = buildNotRecordedFilter($conn, $nextMStart);

            $sql = "SELECT D.DeviceLogId, D.LogDate, UPPER(LTRIM(RTRIM(D.AttDirection))) AS Dir
                    FROM dbo.$deviceTable D
                    WHERE LTRIM(RTRIM(D.UserId)) = ? AND D.LogDate >= ? AND D.LogDate <= ? AND " . $filter[0] . "
                    ORDER BY D.LogDate ASC, D.DeviceLogId ASC";

            $stmt = q($conn, $sql, array_merge([$userId, $from, $to], $filter[1]));

            while ($r = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
                $candidates[] = [
                    'id'  => $r['DeviceLogId'],
                    's'   => toDateTimeString($r['LogDate']),
                    'dir' => $r['Dir']
                ];
            }
        }
    }

    $found = null;

    foreach ($candidates as $p) {
        $notUsed = true;

        if ($sameMonth && isset($usedNow[$p['id']])) {
            $notUsed = false;
        }

        if ($found === null && $notUsed && $p['dir'] === 'OUT' && $p['s'] >= $from && $p['s'] <= $to && $p['s'] > $nightInStr) {
            $found = $p;
            $found['sameMonth'] = $sameMonth;
        }
    }

    return $found;
}

// Insert skipped/checked DeviceLogIds into OverTimeAttendanceCheck in batches
function flushTracking($conn, $trackTable, &$ids, &$stats) {
    $chunks = array_chunk($ids, 500);

    foreach ($chunks as $chunk) {
        $placeholders = implode(", ", array_fill(0, count($chunk), "(?)"));
        q($conn, "INSERT INTO dbo.$trackTable (DeviceLogId) VALUES " . $placeholders, $chunk);
        $stats['savedInOverTimeCheck'] += count($chunk);
    }

    $ids = [];
}


// All punches of one user between $from and $to (recorded or not)
function loadUserPunches($conn, $deviceTable, $userId, $from, $to) {
    $list = [];

    $stmt = q($conn,
        "SELECT D.DeviceLogId, D.LogDate, UPPER(LTRIM(RTRIM(D.AttDirection))) AS Dir
         FROM dbo.$deviceTable D
         WHERE LTRIM(RTRIM(D.UserId)) = ? AND D.LogDate >= ? AND D.LogDate <= ?",
        [$userId, $from, $to]
    );

    while ($r = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $list[] = ['id' => $r['DeviceLogId'], 's' => toDateTimeString($r['LogDate']), 'dir' => $r['Dir']];
    }

    return $list;
}

// Removes the given DeviceLogIds from OverTimeAttendanceCheck
function removeFromTracking($conn, $trackTable, $ids) {
    $removed = 0;

    foreach (array_chunk($ids, 500) as $chunk) {
        $marks = implode(", ", array_fill(0, count($chunk), "?"));
        $stmt = q($conn, "DELETE FROM dbo.$trackTable WHERE DeviceLogId IN ($marks)", $chunk);
        $removed += max(0, (int) sqlsrv_rows_affected($stmt));
    }

    return $removed;
}

function isNightOutTime($punchStr) {
    $t = substr($punchStr, 11);
    return $t >= NIGHT_OUT_FROM && $t <= NIGHT_OUT_TO;
}

// Makes one user's days "not recorded" again, so the normal logic decides them again
function resetUserDays($conn, $mStart, $userId, $fromDate, $toDate, &$stats) {
    $suffix    = monthSuffix($mStart);
    $destTable = "NewAttendanceLogs_" . $suffix;

    $dayIds = [];

    foreach (loadUserPunches($conn, "DeviceLogs_" . $suffix, $userId, $fromDate . ' 00:00:00', $toDate . ' 23:59:59') as $p) {
        $dayIds[] = $p['id'];
    }

    // 1. delete NewAttendanceLogs rows of these days (a copy is kept in the log file)
    foreach (array_chunk($dayIds, 500) as $chunk) {
        $marks = implode(", ", array_fill(0, count($chunk), "?"));

        $stmt = q($conn, "SELECT * FROM dbo.$destTable WHERE InDeviceLogId IN ($marks)", $chunk);

        while ($r = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            writeDebugLog("RECALC: REMOVED FROM " . $destTable . " | UserId: " . $userId . " | " . json_encode($r));
            $stats['recalcRowsRemoved']++;
        }

        q($conn, "DELETE FROM dbo.$destTable WHERE InDeviceLogId IN ($marks)", $chunk);
    }

    // 2. remove all punches of these days from OverTimeAttendanceCheck
    $removed = removeFromTracking($conn, "OverTimeAttendanceCheck_" . $suffix, $dayIds);

    // 3. remove next morning's OUT too (possible night OUT, can be in next month's tables)
    $nextDate   = date('Y-m-d', strtotime($toDate . ' +1 day'));
    $nextSuffix = monthSuffix($nextDate);

    if (tableExists($conn, "DeviceLogs_" . $nextSuffix) && isNewTrackTable($conn, "OverTimeAttendanceCheck_" . $nextSuffix)) {
        $outIds = [];

        foreach (loadUserPunches($conn, "DeviceLogs_" . $nextSuffix, $userId, $nextDate . ' ' . NIGHT_OUT_FROM, $nextDate . ' ' . NIGHT_OUT_TO) as $p) {
            if ($p['dir'] === 'OUT') {
                $outIds[] = $p['id'];
            }
        }

        $removed += removeFromTracking($conn, "OverTimeAttendanceCheck_" . $nextSuffix, $outIds);
    }

    $stats['recalcPunchesReopened'] += $removed;

    writeDebugLog("RECALC: REOPENED | UserId: " . $userId . " | Days: " . $fromDate . " to " . $toDate . " | Removed from OverTimeAttendanceCheck: " . $removed);
}

// Finds manual punches (DeviceId 5) not recorded yet and reopens the affected days
function reopenManualPunchDays($conn, $mStart, $now, &$stats) {
    $deviceTable = "DeviceLogs_" . monthSuffix($mStart);
    $filter      = buildNotRecordedFilter($conn, $mStart);
    $manual      = [];

    $stmt = q($conn,
        "SELECT D.DeviceLogId, LTRIM(RTRIM(D.UserId)) AS UserId, D.LogDate, UPPER(LTRIM(RTRIM(D.AttDirection))) AS Dir
         FROM dbo.$deviceTable D
         WHERE D.DeviceId = ? AND " . $filter[0] . "
         ORDER BY D.LogDate ASC, D.DeviceLogId ASC",
        array_merge([MANUAL_DEVICE_ID], $filter[1])
    );

    while ($r = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        $manual[] = ['id' => $r['DeviceLogId'], 'user' => (string) $r['UserId'], 's' => toDateTimeString($r['LogDate']), 'dir' => $r['Dir']];
    }

    foreach ($manual as $p) {
        $workDate = substr($p['s'], 0, 10);
        $nextDate = date('Y-m-d', strtotime($workDate . ' +1 day'));

        // day not closed yet: a later run handles it
        if ($now > $nextDate . ' ' . NIGHT_OUT_TO) {
            $fromDate = $workDate;

            // a morning OUT can be the forgotten night OUT of the previous day
            if ($p['dir'] === 'OUT' && isNightOutTime($p['s']) && $workDate > $mStart) {
                $fromDate = date('Y-m-d', strtotime($workDate . ' -1 day'));
            }

            writeDebugLog("RECALC: MANUAL PUNCH | DeviceLogId: " . $p['id'] . " | UserId: " . $p['user'] . " | " . $p['dir'] . "@" . $p['s']);
            resetUserDays($conn, $mStart, $p['user'], $fromDate, $workDate, $stats);
            $stats['manualPunchesFound']++;
        }
    }

    // Manual night OUT on the 1st of NEXT month belongs to the last day of THIS month
    $nextMStart  = date('Y-m-01', strtotime($mStart . ' +1 month'));
    $lastDate    = date('Y-m-d', strtotime($nextMStart . ' -1 day'));
    $nextDevice  = "DeviceLogs_" . monthSuffix($nextMStart);
    $destTable   = "NewAttendanceLogs_" . monthSuffix($mStart);

    if ($now > $nextMStart . ' ' . NIGHT_OUT_TO && tableExists($conn, $nextDevice)) {
        $users = [];

        $stmt = q($conn,
            "SELECT DISTINCT LTRIM(RTRIM(D.UserId)) AS UserId
             FROM dbo.$nextDevice D
             WHERE D.DeviceId = ? AND UPPER(LTRIM(RTRIM(D.AttDirection))) = 'OUT' AND D.LogDate >= ? AND D.LogDate <= ?",
            [MANUAL_DEVICE_ID, $nextMStart . ' ' . NIGHT_OUT_FROM, $nextMStart . ' ' . NIGHT_OUT_TO]
        );

        while ($r = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $users[] = (string) $r['UserId'];
        }

        foreach ($users as $userId) {
            // only when the last day has no overtime row yet
            $row = sqlsrv_fetch_array(
                q($conn,
                    "SELECT COUNT(*) AS Cnt FROM dbo.$destTable N
                     INNER JOIN dbo.$deviceTable D ON D.DeviceLogId = N.InDeviceLogId
                     WHERE LTRIM(RTRIM(D.UserId)) = ? AND D.LogDate >= ? AND D.LogDate < ?",
                    [$userId, $lastDate . ' 00:00:00', $nextMStart . ' 00:00:00']
                ),
                SQLSRV_FETCH_ASSOC
            );

            if ((int) $row['Cnt'] === 0) {
                writeDebugLog("RECALC: MANUAL NIGHT OUT ON " . $nextMStart . " | UserId: " . $userId);
                resetUserDays($conn, $mStart, $userId, $lastDate, $lastDate, $stats);
                $stats['manualPunchesFound']++;
            }
        }
    }
}

/* =====================================================================
   CONNECT
   ===================================================================== */

$conn = sqlsrv_connect($sqlConfig["server"], [
    "Database" => $sqlConfig["database"],
    "UID" => $sqlConfig["uid"],
    "PWD" => $sqlConfig["pwd"]
]);

if (!$conn) {
    die(json_encode(sqlsrv_errors()));
}

writeDebugLog("==================================================");
writeDebugLog("SCRIPT STARTED");

$now = date('Y-m-d H:i:s');

// Employees: device code (DeviceLogs.UserId) -> EmployeeId
$empMap = [];
$stmt = q($conn, "SELECT EmployeeId, LTRIM(RTRIM(EmployeeCodeInDevice)) AS Code FROM dbo.Employees WHERE EmployeeCodeInDevice IS NOT NULL AND LTRIM(RTRIM(EmployeeCodeInDevice)) <> ''");

while ($r = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
    $empMap[(string) $r['Code']] = $r['EmployeeId'];
}

writeDebugLog("Employees loaded: " . count($empMap));

// only the month set at the top of the script
$months = [sprintf('%04d-%02d-01', $processYear, $processMonth)];

writeDebugLog("Processing month set manually: " . $processMonth . "/" . $processYear);

$stats = [
    'punchesRead'          => 0,
    'employeeDaysChecked'  => 0,
    'doubleShiftInserted'  => 0,
    'noDoubleShift'        => 0,
    'nightOutNotFound'     => 0,
    'noEmployeeMapping'    => 0,
    'savedInOverTimeCheck' => 0,
    'pendingPunches'        => 0,
    'manualPunchesFound'    => 0,
    'recalcRowsRemoved'     => 0,
    'recalcPunchesReopened' => 0
];

$lastProcessed = [];

/* =====================================================================
   PROCESS EACH MONTH
   ===================================================================== */

foreach ($months as $mStart) {
    $suffix      = monthSuffix($mStart);
    $deviceTable = "DeviceLogs_" . $suffix;
    $destTable   = "NewAttendanceLogs_" . $suffix;
    $trackTable  = "OverTimeAttendanceCheck_" . $suffix;

    writeDebugLog("--------------------------------------------------");
    writeDebugLog("MONTH: " . $suffix);

    if (!tableExists($conn, $deviceTable)) {
        writeDebugLog("Device table missing: " . $deviceTable . ". Skipping month " . $suffix);
    } else if (!isNewDestTable($conn, $destTable)) {
        writeDebugLog($destTable . " is missing or does not have the new columns (needs EmployeeId, InDeviceLogId, OutDeviceLogId). Skipping month " . $suffix);
    } else if (!isNewTrackTable($conn, $trackTable)) {
        writeDebugLog($trackTable . " is missing or still has the OLD columns (needs DeviceLogId). Skipping month " . $suffix);
    } else {
        // all-or-nothing: if the script stops midway, SQL Server rolls everything back
        if (!sqlsrv_begin_transaction($conn)) {
            die(json_encode(sqlsrv_errors()));
        }

        // manual punches (DeviceId 5) added later: reopen those days so they are decided again below
        reopenManualPunchDays($conn, $mStart, $now, $stats);

        $filter = buildNotRecordedFilter($conn, $mStart);

        // first DeviceLogId not yet in NewAttendanceLogs / OverTimeAttendanceCheck
        $row = sqlsrv_fetch_array(
            q($conn, "SELECT MIN(D.DeviceLogId) AS FirstPending FROM dbo.$deviceTable D WHERE " . $filter[0], $filter[1]),
            SQLSRV_FETCH_ASSOC
        );

        if ($row['FirstPending'] === null) {
            writeDebugLog("Nothing new to check in " . $deviceTable);
        } else {
            $lastProcessedId = (int) $row['FirstPending'] - 1;
            $lastProcessed[$suffix] = $lastProcessedId;

            writeDebugLog("Last processed DeviceLogId: " . $lastProcessedId . " | Checking from: " . $row['FirstPending']);

            // all unrecorded punches after the last processed id
            $sql = "SELECT D.DeviceLogId, LTRIM(RTRIM(D.UserId)) AS UserId, D.LogDate, UPPER(LTRIM(RTRIM(D.AttDirection))) AS Dir
                    FROM dbo.$deviceTable D
                    WHERE D.DeviceLogId > ? AND " . $filter[0] . "
                    ORDER BY D.DeviceLogId ASC";

            $stmt = q($conn, $sql, array_merge([$lastProcessedId], $filter[1]));

            $groups = [];   // "UserId|Y-m-d" => punches
            $byUser = [];   // UserId => punches (used to find night OUT on next day)

            while ($r = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
                $p = [
                    'id'  => $r['DeviceLogId'],
                    's'   => toDateTimeString($r['LogDate']),
                    'dir' => $r['Dir']
                ];

                $userId = (string) $r['UserId'];

                $groups[$userId . '|' . substr($p['s'], 0, 10)][] = $p;
                $byUser[$userId][] = $p;

                $stats['punchesRead']++;
            }

            uksort($groups, 'compareGroupKeys');

            foreach ($groups as $k => $list) {
                usort($list, 'sortByTime');
                $groups[$k] = $list;
            }

            foreach ($byUser as $k => $list) {
                usort($list, 'sortByTime');
                $byUser[$k] = $list;
            }

            $usedNow  = [];   // DeviceLogIds of this month used as night OUT during this run
            $trackIds = [];   // DeviceLogIds to save in OverTimeAttendanceCheck

            foreach ($groups as $key => $groupPunches) {
                $keyParts = explode('|', $key, 2);
                $userId   = $keyParts[0];
                $workDate = $keyParts[1];
                $nextDate = date('Y-m-d', strtotime($workDate . ' +1 day'));

                $dayClosed = ($now > $nextDate . ' ' . NIGHT_OUT_TO);

                // remove punches already used as night OUT of the previous day in this run
                $punches = [];

                foreach ($groupPunches as $p) {
                    if (!isset($usedNow[$p['id']])) {
                        $punches[] = $p;
                    }
                }

                if (empty($punches)) {
                    // everything of this day was already used
                } else if (!$dayClosed) {
                    // night OUT window not over yet -> leave for a later run
                    $stats['pendingPunches'] += count($punches);
                } else {
                    $stats['employeeDaysChecked']++;

                    // only IN / OUT punches take part; anything else is just recorded
                    $valid = [];

                    foreach ($punches as $p) {
                        if ($p['dir'] === 'IN' || $p['dir'] === 'OUT') {
                            $valid[] = $p;
                        } else {
                            $trackIds[] = $p['id'];
                        }
                    }

                    // 1. IN,IN,OUT,OUT,IN -> IN,OUT,IN
                    $seq = collapsePunches($valid);

                    // 2. drop leading OUTs (previous night's out punch)
                    while (!empty($seq) && $seq[0]['dir'] === 'OUT') {
                        array_shift($seq);
                    }

                    if (count($seq) >= 2) {
                        $daySeconds = strtotime($seq[1]['s']) - strtotime($seq[0]['s']);

                        if ($daySeconds < MIN_DAY_SHIFT_MINUTES * 60) {
                            writeDebugLog("DAY SHIFT UNDER " . MIN_DAY_SHIFT_MINUTES . " MINUTES, NIGHT SKIPPED | UserId: " . $userId . " | Date: " . $workDate . " | " . patternString($seq));
                            $seq = [];
                        }
                    }

                    // 3. IN > OUT > IN : night IN = first IN from the 3rd punch on, between NIGHT_IN_FROM and NIGHT_IN_TO
                    $nightIdx = null;

                    for ($i = 2; $i < count($seq); $i++) {
                        $t = substr($seq[$i]['s'], 11);

                        if ($nightIdx === null && $seq[$i]['dir'] === 'IN' && $t >= NIGHT_IN_FROM && $t <= NIGHT_IN_TO) {
                            $nightIdx = $i;
                        }
                    }

                    $nightIn  = null;
                    $nightOut = null;

                    if ($nightIdx !== null) {
                        $nightIn  = $seq[$nightIdx];
                        $nightOut = findNightOut($conn, $byUser, $usedNow, $userId, $nextDate, $nightIn['s'], $mStart);
                    }

                    $employeeId = null;

                    if (isset($empMap[$userId])) {
                        $employeeId = $empMap[$userId];
                    }

                    if ($nightIn !== null && $nightOut !== null && $employeeId === null) {
                        // double shift found but this device user is not in Employees -> record as checked
                        foreach ($valid as $p) {
                            $trackIds[] = $p['id'];
                        }

                        $stats['noEmployeeMapping']++;
                        writeDebugLog("DOUBLE SHIFT BUT NO EMPLOYEE FOUND IN Employees | UserId: " . $userId . " | Date: " . $workDate);
                    } else if ($nightIn !== null && $nightOut !== null) {
                        // 4. proper second shift: IN and OUT found -> NewAttendanceLogs
                        $duration = durationHMS($nightIn['s'], $nightOut['s']);

                        q($conn,
                            "INSERT INTO dbo.$destTable (EmployeeId, InDeviceLogId, OutDeviceLogId, InTime, OutTime, InPunchDate, OutPunchDate, Duration) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                            [$employeeId, $nightIn['id'], $nightOut['id'], substr($nightIn['s'], 11), substr($nightOut['s'], 11), $nightIn['s'], $nightOut['s'], $duration]
                        );

                        if ($nightOut['sameMonth']) {
                            $usedNow[$nightOut['id']] = true;
                        }

                        // all other punches of this day are recorded as checked
                        foreach ($valid as $p) {
                            if ($p['id'] !== $nightIn['id']) {
                                $trackIds[] = $p['id'];
                            }
                        }

                        $stats['doubleShiftInserted']++;

                        writeDebugLog(
                            "DOUBLE SHIFT INSERTED | UserId: " . $userId . " | EmployeeId: " . $employeeId . " | Date: " . $workDate .
                            " | Day: " . $seq[0]['s'] . " -> " . $seq[$nightIdx - 1]['s'] .
                            " | Night: " . $nightIn['s'] . " -> " . $nightOut['s'] .
                            " | Duration: " . $duration .
                            " | InDeviceLogId: " . $nightIn['id'] . " | OutDeviceLogId: " . $nightOut['id']
                        );
                    } else {
                        // not a double shift (or night OUT missing) -> all punches to OverTimeAttendanceCheck
                        foreach ($valid as $p) {
                            $trackIds[] = $p['id'];
                        }

                        if ($nightIn === null) {
                            $stats['noDoubleShift']++;
                            writeDebugLog("NO DOUBLE SHIFT | UserId: " . $userId . " | Date: " . $workDate . " | " . patternString($seq));
                        } else {
                            $stats['nightOutNotFound']++;
                            writeDebugLog("NIGHT IN FOUND BUT NO OUT (" . NIGHT_OUT_FROM . "-" . NIGHT_OUT_TO . ") | UserId: " . $userId . " | Date: " . $workDate . " | Night IN: " . $nightIn['s']);
                        }
                    }
                }

                if (count($trackIds) >= 500) {
                    flushTracking($conn, $trackTable, $trackIds, $stats);
                }
            }

            flushTracking($conn, $trackTable, $trackIds, $stats);
        }

        $stmt = null;   

        if (!sqlsrv_commit($conn)) {
            writeDebugLog("COMMIT FAILED: " . json_encode(sqlsrv_errors()));
            die(json_encode(sqlsrv_errors()));
        }
    }
}

/* =====================================================================
   RESULT
   ===================================================================== */

$response = array_merge(
    ["success" => true, "lastProcessedDeviceLogIdBeforeRun" => $lastProcessed],
    $stats
);

writeDebugLog("SCRIPT COMPLETED: " . json_encode($response));
writeDebugLog("==================================================");

echo json_encode($response, JSON_PRETTY_PRINT);

sqlsrv_close($conn);