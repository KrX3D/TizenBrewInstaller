class Connection {
    constructor(connection) {
        this.connection = connection;
    }

    send(data) {
        this.connection.send(JSON.stringify(data));
    }

    Event(event, payload) {
        return { type: event, payload };
    }
}

const Events = {
    InstallPackage:           1,
    NavigateDirectory:        2,
    Error:                    3,
    InstallationStatus:       4,
    DeleteConfiguration:      5,
    ConnectToTV:              6,
    InstallFile:              7,
    GitHubTokenAddress:       8,
    GitHubToken:              9,
    RemoteInstall:            10,
    RemoteSources:            11,
    SelfUpdate:               12,
};

module.exports = { Connection, Events };