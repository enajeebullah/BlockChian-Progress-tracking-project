// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract AssignmentProgressTracker {
    enum Status {
        Pending,
        InProgress,
        Submitted,
        Reviewed
    }

    struct Assignment {
        uint256 taskId;
        address teacherWallet;
        address studentWallet;
        string title;
        string description;
        uint64 deadline;
        uint8 progress;
        Status status;
        uint64 createdAt;
        uint64 updatedAt;
    }

    error AssignmentNotFound();
    error InvalidAddress();
    error InvalidDeadline();
    error InvalidProgress();
    error InvalidStatus();
    error Unauthorized();
    error EmptyTitle();

    address public immutable owner;
    uint256 public nextTaskId = 1;
    mapping(address teacherWallet => bool isAuthorized) public teachers;
    mapping(uint256 taskId => Assignment assignment) private assignments;
    mapping(address studentWallet => uint256[] taskIds) private studentAssignmentIds;
    mapping(address teacherWallet => uint256[] taskIds) private teacherAssignmentIds;

    event TeacherAuthorizationUpdated(
        address indexed teacherWallet,
        bool isAuthorized
    );
    event AssignmentCreated(
        uint256 indexed taskId,
        address indexed teacherWallet,
        address indexed studentWallet,
        string title,
        uint64 deadline,
        uint64 timestamp
    );
    event ProgressUpdated(
        uint256 indexed taskId,
        address indexed studentWallet,
        uint8 progress,
        uint64 timestamp
    );
    event AssignmentSubmitted(
        uint256 indexed taskId,
        address indexed studentWallet,
        uint64 timestamp
    );
    event AssignmentReviewed(
        uint256 indexed taskId,
        address indexed teacherWallet,
        uint64 timestamp
    );

    constructor() {
        owner = msg.sender;
        teachers[msg.sender] = true;
        emit TeacherAuthorizationUpdated(msg.sender, true);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyAssignedStudent(uint256 taskId) {
        Assignment storage assignment = _getAssignment(taskId);
        if (msg.sender != assignment.studentWallet) revert Unauthorized();
        _;
    }

    modifier onlyAssignmentTeacher(uint256 taskId) {
        Assignment storage assignment = _getAssignment(taskId);
        if (msg.sender != assignment.teacherWallet) revert Unauthorized();
        _;
    }

    function setTeacher(
        address teacherWallet,
        bool isAuthorized
    ) external onlyOwner {
        if (teacherWallet == address(0)) revert InvalidAddress();
        teachers[teacherWallet] = isAuthorized;
        emit TeacherAuthorizationUpdated(teacherWallet, isAuthorized);
    }

    function createAssignment(
        address studentWallet,
        string calldata title,
        string calldata description,
        uint64 deadline
    ) external returns (uint256 taskId) {
        if (!teachers[msg.sender]) revert Unauthorized();
        if (studentWallet == address(0) || msg.sender == address(0)) {
            revert InvalidAddress();
        }
        if (bytes(title).length == 0) revert EmptyTitle();
        if (deadline <= block.timestamp) revert InvalidDeadline();

        taskId = nextTaskId++;
        uint64 timestamp = uint64(block.timestamp);
        assignments[taskId] = Assignment({
            taskId: taskId,
            teacherWallet: msg.sender,
            studentWallet: studentWallet,
            title: title,
            description: description,
            deadline: deadline,
            progress: 0,
            status: Status.Pending,
            createdAt: timestamp,
            updatedAt: timestamp
        });
        studentAssignmentIds[studentWallet].push(taskId);
        teacherAssignmentIds[msg.sender].push(taskId);

        emit AssignmentCreated(
            taskId,
            msg.sender,
            studentWallet,
            title,
            deadline,
            timestamp
        );
    }

    function updateProgress(
        uint256 taskId,
        uint8 progress
    ) external onlyAssignedStudent(taskId) {
        Assignment storage assignment = assignments[taskId];
        if (progress > 100) revert InvalidProgress();
        if (
            assignment.status == Status.Submitted ||
            assignment.status == Status.Reviewed
        ) {
            revert InvalidStatus();
        }

        assignment.progress = progress;
        assignment.status = progress == 0 ? Status.Pending : Status.InProgress;
        assignment.updatedAt = uint64(block.timestamp);

        emit ProgressUpdated(
            taskId,
            msg.sender,
            progress,
            assignment.updatedAt
        );
    }

    function submitAssignment(
        uint256 taskId
    ) external onlyAssignedStudent(taskId) {
        Assignment storage assignment = assignments[taskId];
        if (assignment.status == Status.Submitted || assignment.status == Status.Reviewed) {
            revert InvalidStatus();
        }
        if (assignment.progress != 100) revert InvalidProgress();

        assignment.status = Status.Submitted;
        assignment.updatedAt = uint64(block.timestamp);
        emit AssignmentSubmitted(taskId, msg.sender, assignment.updatedAt);
    }

    function reviewAssignment(
        uint256 taskId
    ) external onlyAssignmentTeacher(taskId) {
        Assignment storage assignment = assignments[taskId];
        if (assignment.status != Status.Submitted) revert InvalidStatus();

        assignment.status = Status.Reviewed;
        assignment.updatedAt = uint64(block.timestamp);
        emit AssignmentReviewed(taskId, msg.sender, assignment.updatedAt);
    }

    function getAssignment(
        uint256 taskId
    ) external view returns (Assignment memory) {
        return _getAssignment(taskId);
    }

    function getStudentAssignmentIds(
        address studentWallet
    ) external view returns (uint256[] memory) {
        return studentAssignmentIds[studentWallet];
    }

    function getTeacherAssignmentIds(
        address teacherWallet
    ) external view returns (uint256[] memory) {
        return teacherAssignmentIds[teacherWallet];
    }

    function _getAssignment(
        uint256 taskId
    ) private view returns (Assignment storage assignment) {
        assignment = assignments[taskId];
        if (assignment.taskId == 0) revert AssignmentNotFound();
    }
}
